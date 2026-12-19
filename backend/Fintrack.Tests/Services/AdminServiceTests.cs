using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Common;
using Fintrack.App.Features.Admin;
using Fintrack.App.Features.Admin.Models;
using Fintrack.App.Features.Rates;
using Fintrack.Database;
using Fintrack.Database.Entities;
using FluentAssertions;
using FluentValidation;
using FluentValidation.TestHelper;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace Fintrack.Tests.Services;

public class AdminServiceTests : TestBase
{
    private const string NonAdminId = "Wrong_id";
    private static readonly Guid NotificationId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B4");
    private static readonly Guid CategoryId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B5");
    private static readonly Guid MissingId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B0");

    private readonly Mock<IExchangeRateService> _exchangeRateService = new();

    private AdminService CreateService(DatabaseContext context)
    {
        return new AdminService(context, _exchangeRateService.Object);
    }

    private async Task InitializeAsync()
    {
        await using var context = CreateContext();

        context.Logs.AddRange(
            new Log { TimeStamp = DateTime.Now, Level = "Information", Message = "first", Exception = "ex1" },
            new Log { TimeStamp = DateTime.Now, Level = "Error", Message = "second", Exception = "ex2" });

        context.Notifications.Add(new Notification
        {
            Id = NotificationId,
            Type = "update",
            Message = "Message",
            Url = "/networth/data",
            ValidFrom = DateTime.Today,
            ValidUntil = DateTime.Today.AddDays(1),
            IsActive = true
        });
        context.UserNotifications.Add(new UserNotification { NotificationId = NotificationId, UserId = UserId });

        context.PropertyCategories.Add(new PropertyCategory
            { Id = CategoryId, Name = "Rent", Type = "rent", IsCost = true });
        context.Properties.Add(new Database.Entities.Property { Id = Guid.NewGuid(), Name = "Flat", UserId = UserId });
        context.PropertyTransactions.Add(new PropertyTransaction { CategoryId = CategoryId });

        context.NetWorthParts.Add(new NetWorthPart
            { Name = "Cash", Currency = "PLN", Type = "asset", UserId = UserId });
        context.NetWorthEntries.Add(new NetWorthEntry { UserId = UserId });
        context.NetWorthGoals.Add(new NetWorthGoal
            { Name = "Goal", Deadline = DateTime.Now, Value = 1000, ReturnRate = 10, UserId = UserId });

        context.ExchangeRates.Add(new ExchangeRate { Currency = "EUR", Date = DateTime.Today, Rate = 4.5M });

        await context.SaveChangesAsync();
    }

    public static TheoryData<Func<AdminService, Task>> AdminOperations => new()
    {
        s => s.GetLogsAsync(NonAdminId),
        s => s.DeleteLogsAsync(NonAdminId),
        s => s.GetUsersAsync(NonAdminId),
        s => s.GetNotificationsAsync(NonAdminId),
        s => s.AddNotificationAsync(NonAdminId, new NotificationModel { Type = "t", Message = "m" }),
        s => s.UpdateNotificationAsync(NonAdminId, new NotificationModel { Id = NotificationId, Type = "t", Message = "m" }),
        s => s.DuplicateNotificationAsync(NonAdminId, NotificationId),
        s => s.DeleteNotificationAsync(NonAdminId, NotificationId),
        s => s.GetPropertyCategoriesAsync(NonAdminId),
        s => s.AddPropertyCategoryAsync(NonAdminId, new PropertyCategoryModel { Name = "n", Type = "t" }),
        s => s.UpdatePropertyCategoryAsync(NonAdminId, new PropertyCategoryModel { Id = CategoryId, Name = "n", Type = "t" }),
        s => s.GetExchangeRatesAsync(NonAdminId),
        s => s.RefillExchangeRatesAsync(NonAdminId)
    };

    [Theory]
    [MemberData(nameof(AdminOperations))]
    public async Task Operations_ThrowUnauthorized_WhenUserIsNotAdmin(Func<AdminService, Task> operation)
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await FluentActions.Awaiting(() => operation(CreateService(context)))
            .Should().ThrowAsync<UnauthorizedAccessException>();

        _exchangeRateService.Verify(x => x.FillRatesAsync(It.IsAny<bool>(), It.IsAny<CancellationToken>()),
            Times.Never);
        (await context.Logs.CountAsync()).Should().Be(2);
    }

    [Fact]
    public async Task IsAdminAsync_ReturnsTrueOnlyForConfiguredAdmin()
    {
        await using var context = CreateContext();
        var service = CreateService(context);

        (await service.IsAdminAsync(UserId)).Should().BeTrue();
        (await service.IsAdminAsync(NonAdminId)).Should().BeFalse();
        (await service.IsAdminAsync(null!)).Should().BeFalse();
    }

    [Fact]
    public async Task IsAdminAsync_ReturnsFalse_WhenAdminSettingIsMissing()
    {
        await using var context = CreateContext();
        context.Settings.RemoveRange(context.Settings);
        await context.SaveChangesAsync();

        (await CreateService(context).IsAdminAsync(UserId)).Should().BeFalse();
    }

    [Fact]
    public async Task RefillExchangeRatesAsync_FillsAllRates_ForAdmin()
    {
        await using var context = CreateContext();

        await CreateService(context).RefillExchangeRatesAsync(UserId);

        _exchangeRateService.Verify(x => x.FillRatesAsync(true, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task GetLogsAsync_ReturnsNewestLogsUpToLimit()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = CreateService(context);

        var logs = (await service.GetLogsAsync(UserId)).ToList();
        logs.Select(x => x.Message).Should().Equal("second", "first");
        logs[0].Level.Should().Be("Error");
        logs[0].Exception.Should().Be("ex2");
        logs[0].Timestamp.Should().NotBe(default);

        (await service.GetLogsAsync(UserId, 1)).Should().ContainSingle().Which.Message.Should().Be("second");
    }

    [Fact]
    public async Task DeleteLogsAsync_RemovesAllLogs()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await CreateService(context).DeleteLogsAsync(UserId);

        (await context.Logs.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task GetUsersAsync_ReturnsUsersWithCounts()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var user = (await CreateService(context).GetUsersAsync(UserId)).Single();

        user.Id.Should().Be(UserId);
        user.Name.Should().Be("test");
        user.CreationDate.Should().NotBe(default);
        user.LastActivity.Should().NotBe(default);
        user.NewsEmailEnabled.Should().BeTrue();
        user.NewMonthEmailEnabled.Should().BeTrue();
        user.PartsCount.Should().Be(1);
        user.PropertiesCount.Should().Be(1);
        user.EntriesCount.Should().Be(1);
        user.GoalsCount.Should().Be(1);
    }

    [Fact]
    public async Task GetNotificationsAsync_ReturnsNotificationsWithReadCounts()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var notification = (await CreateService(context).GetNotificationsAsync(UserId)).Single();

        notification.Id.Should().Be(NotificationId);
        notification.Type.Should().Be("update");
        notification.Url.Should().Be("/networth/data");
        notification.IsActive.Should().BeTrue();
        notification.UsersCount.Should().Be(1);
        notification.ReadCount.Should().Be(1);
    }

    [Fact]
    public async Task AddNotificationAsync_AddsNotification()
    {
        await using var context = CreateContext();

        await CreateService(context).AddNotificationAsync(UserId, new NotificationModel
        {
            Type = "update",
            Message = "New version",
            Url = "https://fintrack.app/news",
            ValidFrom = DateTime.Today,
            ValidUntil = DateTime.Today.AddDays(7),
            IsActive = true
        });

        var notification = await context.Notifications.SingleAsync();
        notification.Message.Should().Be("New version");
        notification.Url.Should().Be("https://fintrack.app/news");
        notification.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task UpdateNotificationAsync_UpdatesNotification_AndThrowsNotFoundForMissing()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = CreateService(context);

        await service.UpdateNotificationAsync(UserId, new NotificationModel
        {
            Id = NotificationId, Type = "Test11", Message = "Test23", Url = "/property",
            ValidFrom = DateTime.Today, ValidUntil = DateTime.Today, IsActive = false
        });

        var notification = await context.Notifications.SingleAsync();
        notification.Type.Should().Be("Test11");
        notification.Message.Should().Be("Test23");
        notification.Url.Should().Be("/property");
        notification.IsActive.Should().BeFalse();

        await FluentActions.Awaiting(() => service.UpdateNotificationAsync(UserId,
                new NotificationModel { Id = MissingId, Type = "t", Message = "m" }))
            .Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task DuplicateNotificationAsync_CreatesInactiveCopy()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = CreateService(context);

        await service.DuplicateNotificationAsync(UserId, NotificationId);

        var copy = await context.Notifications.SingleAsync(x => x.Id != NotificationId);
        copy.Message.Should().Be("Message");
        copy.IsActive.Should().BeFalse();

        await FluentActions.Awaiting(() => service.DuplicateNotificationAsync(UserId, MissingId))
            .Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task DeleteNotificationAsync_RemovesNotification_AndThrowsNotFoundForMissing()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = CreateService(context);

        await service.DeleteNotificationAsync(UserId, NotificationId);
        (await context.Notifications.CountAsync()).Should().Be(0);

        await FluentActions.Awaiting(() => service.DeleteNotificationAsync(UserId, NotificationId))
            .Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task PropertyCategories_CanBeListedAddedAndUpdated()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = CreateService(context);

        var category = (await service.GetPropertyCategoriesAsync(UserId)).Single();
        category.Name.Should().Be("Rent");
        category.IsCost.Should().BeTrue();
        category.Count.Should().Be(1);

        await service.AddPropertyCategoryAsync(UserId,
            new PropertyCategoryModel { Name = "Income", Type = "rentalIncome", IsCost = false });
        await service.UpdatePropertyCategoryAsync(UserId,
            new PropertyCategoryModel { Id = CategoryId, Name = "Czynsz", Type = "rent", IsCost = true });

        var categories = await context.PropertyCategories.OrderBy(x => x.Name).ToListAsync();
        categories.Select(x => x.Name).Should().Equal("Czynsz", "Income");

        await FluentActions.Awaiting(() => service.UpdatePropertyCategoryAsync(UserId,
                new PropertyCategoryModel { Id = MissingId, Name = "n", Type = "t" }))
            .Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task GetExchangeRatesAsync_ReturnsAllRates()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var rate = (await CreateService(context).GetExchangeRatesAsync(UserId)).Single();

        rate.Currency.Should().Be("EUR");
        rate.Rate.Should().Be(4.5M);
    }

    [Fact]
    public async Task AddNotificationAsync_RejectsInvalidModel()
    {
        await using var context = CreateContext();

        await FluentActions.Awaiting(() => CreateService(context).AddNotificationAsync(UserId,
                new NotificationModel { Url = "javascript:alert(1)" }))
            .Should().ThrowAsync<ValidationException>();
    }

    [Theory]
    [InlineData(null, true)]
    [InlineData("", true)]
    [InlineData("/networth/data", true)]
    [InlineData("https://fintrack.app", true)]
    [InlineData("http://fintrack.app", false)]
    [InlineData("javascript:alert(1)", false)]
    [InlineData("//evil.example", false)]
    [InlineData("networth", false)]
    public void NotificationValidator_ValidatesUrl(string? url, bool isValid)
    {
        var result = new NotificationModelValidator(false).TestValidate(new NotificationModel
        {
            Type = "update", Message = "m", Url = url!, ValidFrom = DateTime.Today, ValidUntil = DateTime.Today
        });

        if (isValid) result.ShouldNotHaveAnyValidationErrors();
        else result.ShouldHaveValidationErrorFor(x => x.Url);
    }

    [Fact]
    public void Validators_ValidateRequiredFields()
    {
        var notification = new NotificationModelValidator(true).TestValidate(new NotificationModel
        {
            ValidFrom = DateTime.Today, ValidUntil = DateTime.Today.AddDays(-1)
        });
        notification.ShouldHaveValidationErrorFor(x => x.Id);
        notification.ShouldHaveValidationErrorFor(x => x.Type);
        notification.ShouldHaveValidationErrorFor(x => x.Message);
        notification.ShouldHaveValidationErrorFor(x => x.ValidUntil);

        var category = new PropertyCategoryModelValidator(true).TestValidate(new PropertyCategoryModel());
        category.ShouldHaveValidationErrorFor(x => x.Id);
        category.ShouldHaveValidationErrorFor(x => x.Name);
        category.ShouldHaveValidationErrorFor(x => x.Type);

        new PropertyCategoryModelValidator(false)
            .TestValidate(new PropertyCategoryModel { Name = "Rent", Type = "rent" })
            .ShouldNotHaveAnyValidationErrors();
    }
}
