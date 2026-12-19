using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Common;
using Fintrack.App.Features.Profile;
using Fintrack.App.Features.Worker;
using Fintrack.App.Mails;
using Fintrack.App.Models;
using Fintrack.Database;
using Fintrack.Database.Entities;
using FluentAssertions;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace Fintrack.Tests.Services;

public class ProfileServiceTests : TestBase
{
    private readonly Mock<IMailSender> _mailSender = new();

    private ProfileService CreateService(DatabaseContext context)
    {
        return new ProfileService(context, _mailSender.Object, NullLogger<ProfileService>.Instance);
    }

    [Fact]
    public async Task GetOrCreateUserAsync_CreatesNewUser()
    {
        await using var context = CreateContext();

        var result = await CreateService(context).GetOrCreateUserAsync("new-user-id", "new@example.com");

        result.IsAdmin.Should().BeFalse();
        result.Currencies.Should().HaveCountGreaterThan(0);
        result.Properties.Should().NotBeNull();
        result.UserSettings.NewsEmailEnabled.Should().BeTrue();
        result.Language.Should().Be("pl");
        (await context.Users.SingleAsync(x => x.Id == "new-user-id")).Email.Should().Be("new@example.com");
    }

    [Fact]
    public async Task GetOrCreateUserAsync_ReturnsExistingUser()
    {
        await using var context = CreateContext();
        context.Users.Add(new User
        {
            Id = "existing-user-id",
            Email = "existing@example.com",
            Currency = "PLN",
            NewMonthEmailEnabled = true,
            NewsEmailEnabled = false
        });
        await context.SaveChangesAsync();

        var result = await CreateService(context).GetOrCreateUserAsync("existing-user-id", "existing@example.com");

        result.Currency.Should().Be("PLN");
        result.UserSettings.NewMonthEmailEnabled.Should().BeTrue();
        result.UserSettings.NewsEmailEnabled.Should().BeFalse();
        (await context.Users.SingleAsync(x => x.Id == "existing-user-id")).LastActivity.Should()
            .BeCloseTo(DateTime.Now, TimeSpan.FromMinutes(1));
    }

    [Fact]
    public async Task GetOrCreateUserAsync_ReturnsAdminFlagAndHidesEntryNotification_WhenEntryExists()
    {
        await using var context = CreateContext();
        context.Notifications.AddRange(
            new Notification
            {
                Type = WorkerService.EntryNotificationType, Message = "Add entry", IsActive = true,
                ValidFrom = DateTime.Now.AddDays(-1), ValidUntil = DateTime.Now.AddDays(1)
            },
            new Notification
            {
                Type = "update", Message = "News", IsActive = true,
                ValidFrom = DateTime.Now.AddDays(-1), ValidUntil = DateTime.Now.AddDays(1)
            });
        context.NetWorthEntries.Add(new NetWorthEntry { UserId = UserId, Date = DateTime.Now });
        await context.SaveChangesAsync();

        var result = await CreateService(context).GetOrCreateUserAsync(UserId, "test@example.com");

        result.IsAdmin.Should().BeTrue();
        result.Notifications.Should().ContainSingle().Which.Type.Should().Be("update");
    }

    [Fact]
    public async Task DeleteUserAsync_RemovesUserAndData()
    {
        await using var context = CreateContext();
        context.NetWorthParts.Add(new NetWorthPart { Name = "Cash", Type = "asset", Currency = "PLN", UserId = UserId });
        context.Properties.Add(new Database.Entities.Property { Name = "Flat", UserId = UserId });
        context.Properties.Add(new Database.Entities.Property { Name = "Other", UserId = OtherUserId });
        await context.SaveChangesAsync();

        await CreateService(context).DeleteUserAsync(UserId);

        (await context.Users.AnyAsync(x => x.Id == UserId)).Should().BeFalse();
        (await context.NetWorthParts.AnyAsync(x => x.UserId == UserId)).Should().BeFalse();
        (await context.Properties.AnyAsync(x => x.UserId == UserId)).Should().BeFalse();
        (await context.Properties.AnyAsync(x => x.UserId == OtherUserId)).Should().BeTrue();
    }

    [Fact]
    public async Task SendMessageAsync_UsesEmailFromToken_NotFromRequest()
    {
        await using var context = CreateContext();

        await CreateService(context).SendMessageAsync(UserId, "verified@example.com", new MessageModel
        {
            Email = "spoofed@example.com",
            Topic = "Hello",
            Message = "<b>Hi</b>"
        });

        _mailSender.Verify(x => x.SendUserMessage(
            It.Is<MessageModel>(m => m.Email == "verified@example.com" && m.Topic == "Hello" && m.Message == "<b>Hi</b>"),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task SendMessageAsync_RejectsInvalidMessage()
    {
        await using var context = CreateContext();
        var service = CreateService(context);

        await FluentActions.Awaiting(() => service.SendMessageAsync(UserId, "a@b.c", null!))
            .Should().ThrowAsync<ValidationException>();
        await FluentActions.Awaiting(() => service.SendMessageAsync(UserId, "a@b.c",
                new MessageModel { Topic = new string('x', 201), Message = "m" }))
            .Should().ThrowAsync<ValidationException>();
        await FluentActions.Awaiting(() => service.SendMessageAsync(UserId, "a@b.c",
                new MessageModel { Topic = "t", Message = "" }))
            .Should().ThrowAsync<ValidationException>();

        _mailSender.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task MarkNotificationAsReadAsync_MarksOnce_AndRejectsUnknownNotification()
    {
        await using var context = CreateContext();
        var notification = new Notification { Type = "update", Message = "m", IsActive = true };
        context.Notifications.Add(notification);
        await context.SaveChangesAsync();
        var service = CreateService(context);

        await service.MarkNotificationAsReadAsync(UserId, notification.Id);
        await service.MarkNotificationAsReadAsync(UserId, notification.Id);

        (await context.UserNotifications.CountAsync()).Should().Be(1);
        await FluentActions.Awaiting(() => service.MarkNotificationAsReadAsync(UserId, Guid.NewGuid()))
            .Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task SetSettingAsync_UpdatesKnownSettings_AndRejectsUnknown()
    {
        await using var context = CreateContext();
        var service = CreateService(context);

        await service.SetSettingAsync(UserId, "NewsEmailEnabled", false);
        await service.SetSettingAsync(UserId, "NewMonthEmailEnabled", false);

        var user = await context.Users.SingleAsync(x => x.Id == UserId);
        user.NewsEmailEnabled.Should().BeFalse();
        user.NewMonthEmailEnabled.Should().BeFalse();

        await FluentActions.Awaiting(() => service.SetSettingAsync(UserId, "Currency", true))
            .Should().ThrowAsync<ValidationException>();
    }

    [Fact]
    public async Task SetLanguageAsync_StoresSupportedLanguage_AndRejectsOthers()
    {
        await using var context = CreateContext();
        var service = CreateService(context);

        (await service.GetOrCreateUserAsync(UserId, "test@example.com")).Language.Should().Be("pl");

        await service.SetLanguageAsync(UserId, "en");
        (await context.Users.SingleAsync(x => x.Id == UserId)).Language.Should().Be("en");
        (await service.GetOrCreateUserAsync(UserId, "test@example.com")).Language.Should().Be("en");

        foreach (var invalid in new[] { null, "", "de", "EN", "english" })
            await FluentActions.Awaiting(() => service.SetLanguageAsync(UserId, invalid))
                .Should().ThrowAsync<ValidationException>();
        (await context.Users.SingleAsync(x => x.Id == UserId)).Language.Should().Be("en");

        await FluentActions.Awaiting(() => service.SetLanguageAsync("unknown", "pl"))
            .Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task SetMailVerificationSentAsync_SetsDate_AndThrowsNotFoundForUnknownUser()
    {
        await using var context = CreateContext();
        var service = CreateService(context);

        await service.SetMailVerificationSentAsync(UserId);

        (await context.Users.SingleAsync(x => x.Id == UserId)).VerificationMailSent.Should().NotBeNull();
        await FluentActions.Awaiting(() => service.SetMailVerificationSentAsync("unknown"))
            .Should().ThrowAsync<NotFoundException>();
    }
}
