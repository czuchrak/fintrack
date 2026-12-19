using System;
using System.Linq;
using System.Threading.Tasks;
using Fintrack.App.Common;
using Fintrack.App.Features.Property;
using Fintrack.App.Features.Property.Models;
using Fintrack.Database.Entities;
using FluentAssertions;
using FluentValidation;
using FluentValidation.TestHelper;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Fintrack.Tests.Services;

public class PropertyServiceTests : TestBase
{
    private static readonly Guid PropertyId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B4");
    private static readonly Guid InactivePropertyId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B7");
    private static readonly Guid OtherUserPropertyId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B8");
    private static readonly Guid CategoryId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B5");
    private static readonly Guid TransactionId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B6");
    private static readonly Guid OtherUserTransactionId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B9");
    private static readonly Guid MissingId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B0");

    private async Task InitializeAsync()
    {
        await using var context = CreateContext();

        context.PropertyCategories.Add(new PropertyCategory
            { Id = CategoryId, Name = "Rent", Type = "rent", IsCost = true });

        context.Properties.AddRange(
            new Database.Entities.Property
                { Id = PropertyId, Name = "Active Property", IsActive = true, UserId = UserId },
            new Database.Entities.Property
                { Id = InactivePropertyId, Name = "Inactive Property", IsActive = false, UserId = UserId },
            new Database.Entities.Property
                { Id = OtherUserPropertyId, Name = "Other User Property", IsActive = true, UserId = OtherUserId });

        context.PropertyTransactions.AddRange(
            new PropertyTransaction
            {
                Id = TransactionId, PropertyId = PropertyId, CategoryId = CategoryId, Value = 100,
                Date = DateTime.Parse("2022-01-01"), Details = "Initial"
            },
            new PropertyTransaction
            {
                Id = OtherUserTransactionId, PropertyId = OtherUserPropertyId, CategoryId = CategoryId, Value = 1,
                Date = DateTime.Parse("2022-01-01")
            });

        await context.SaveChangesAsync();
    }

    [Fact]
    public async Task GetAllAsync_ReturnsOnlyUserProperties()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = new PropertyService(context);

        var properties = (await service.GetAllAsync(UserId)).ToList();

        properties.Should().HaveCount(2);
        properties.Should().Contain(p => p.Name == "Active Property" && p.IsActive);
        properties.Should().Contain(p => p.Name == "Inactive Property" && !p.IsActive);
        properties.Should().NotContain(p => p.Name == "Other User Property");
        (await service.GetAllAsync("new-user")).Should().BeEmpty();
    }

    [Fact]
    public async Task GetDetailsAsync_ReturnsTransactionsAndCategories()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var details = await new PropertyService(context).GetDetailsAsync(UserId, PropertyId);

        details.Name.Should().Be("Active Property");
        details.Transactions.Should().ContainSingle().Which.Id.Should().Be(TransactionId);
        details.Categories.Should().ContainSingle().Which.Type.Should().Be("rent");
    }

    [Fact]
    public async Task GetDetailsAsync_ThrowsNotFound_ForPropertyOfAnotherUser()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var act = () => new PropertyService(context).GetDetailsAsync(UserId, OtherUserPropertyId);

        await act.Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task AddAsync_AddsProperty()
    {
        await using var context = CreateContext();

        await new PropertyService(context).AddAsync(UserId, new PropertyModel { Name = "Test Property", IsActive = true });

        var property = await context.Properties.SingleAsync();
        property.Name.Should().Be("Test Property");
        property.IsActive.Should().BeTrue();
        property.UserId.Should().Be(UserId);
        property.Id.Should().NotBe(Guid.Empty);
    }

    [Fact]
    public async Task UpdateAsync_UpdatesProperty_AndThrowsNotFoundForMissingOrForeign()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = new PropertyService(context);

        await service.UpdateAsync(UserId, new PropertyModel { Id = PropertyId, Name = "Updated Property", IsActive = false });

        var property = await context.Properties.SingleAsync(x => x.Id == PropertyId);
        property.Name.Should().Be("Updated Property");
        property.IsActive.Should().BeFalse();
        property.UserId.Should().Be(UserId);

        await FluentActions.Awaiting(() =>
                service.UpdateAsync(UserId, new PropertyModel { Id = MissingId, Name = "X" }))
            .Should().ThrowAsync<NotFoundException>();
        await FluentActions.Awaiting(() =>
                service.UpdateAsync(UserId, new PropertyModel { Id = OtherUserPropertyId, Name = "X" }))
            .Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task RemoveAsync_RemovesProperty_AndThrowsNotFoundForMissing()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = new PropertyService(context);

        await service.RemoveAsync(UserId, InactivePropertyId);
        (await context.Properties.AnyAsync(x => x.Id == InactivePropertyId)).Should().BeFalse();

        await FluentActions.Awaiting(() => service.RemoveAsync(UserId, MissingId))
            .Should().ThrowAsync<NotFoundException>();
        await FluentActions.Awaiting(() => service.RemoveAsync(UserId, OtherUserPropertyId))
            .Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task AddTransactionAsync_AddsTransaction()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await new PropertyService(context).AddTransactionAsync(UserId, new PropertyTransactionModel
        {
            PropertyId = PropertyId,
            CategoryId = CategoryId,
            Value = 1500M,
            Date = DateTime.Parse("2022-02-01"),
            Details = "Test Transaction"
        });

        var transaction = await context.PropertyTransactions.SingleAsync(x => x.Details == "Test Transaction");
        transaction.PropertyId.Should().Be(PropertyId);
        transaction.CategoryId.Should().Be(CategoryId);
        transaction.Value.Should().Be(1500M);
        transaction.Date.Should().Be(DateTime.Parse("2022-02-01"));
    }

    [Fact]
    public async Task AddTransactionAsync_RejectsUnknownCategory_AndForeignProperty()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = new PropertyService(context);

        await FluentActions.Awaiting(() => service.AddTransactionAsync(UserId, new PropertyTransactionModel
            {
                PropertyId = PropertyId, CategoryId = MissingId, Value = 1, Date = DateTime.Today
            }))
            .Should().ThrowAsync<ValidationException>();

        await FluentActions.Awaiting(() => service.AddTransactionAsync(UserId, new PropertyTransactionModel
            {
                PropertyId = OtherUserPropertyId, CategoryId = CategoryId, Value = 1, Date = DateTime.Today
            }))
            .Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task UpdateTransactionAsync_UpdatesTransaction()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await new PropertyService(context).UpdateTransactionAsync(UserId, new PropertyTransactionModel
        {
            Id = TransactionId,
            PropertyId = PropertyId,
            CategoryId = CategoryId,
            Value = 200,
            Date = DateTime.Parse("2022-03-04 10:00"),
            Details = "Changed"
        });

        var transaction = await context.PropertyTransactions.SingleAsync(x => x.Id == TransactionId);
        transaction.Value.Should().Be(200);
        transaction.Date.Should().Be(DateTime.Parse("2022-03-04"));
        transaction.Details.Should().Be("Changed");
    }

    [Fact]
    public async Task UpdateTransactionAsync_ThrowsNotFound_ForTransactionOfAnotherProperty()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var act = () => new PropertyService(context).UpdateTransactionAsync(UserId, new PropertyTransactionModel
        {
            Id = OtherUserTransactionId, PropertyId = PropertyId, CategoryId = CategoryId, Value = 1,
            Date = DateTime.Today
        });

        await act.Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task RemoveTransactionAsync_RemovesTransaction_AndRejectsForeignProperty()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = new PropertyService(context);

        await FluentActions.Awaiting(() =>
                service.RemoveTransactionAsync(UserId, OtherUserPropertyId, OtherUserTransactionId))
            .Should().ThrowAsync<NotFoundException>();

        await service.RemoveTransactionAsync(UserId, PropertyId, TransactionId);

        (await context.PropertyTransactions.AnyAsync(x => x.Id == TransactionId)).Should().BeFalse();
        (await context.PropertyTransactions.AnyAsync(x => x.Id == OtherUserTransactionId)).Should().BeTrue();
    }

    [Fact]
    public void Validators_ValidateFields()
    {
        new PropertyModelValidator(false).TestValidate(new PropertyModel { Name = "Test Property" })
            .ShouldNotHaveAnyValidationErrors();

        var property = new PropertyModelValidator(true).TestValidate(new PropertyModel());
        property.ShouldHaveValidationErrorFor(x => x.Id);
        property.ShouldHaveValidationErrorFor(x => x.Name);

        new PropertyTransactionModelValidator(false).TestValidate(new PropertyTransactionModel
        {
            PropertyId = PropertyId, CategoryId = CategoryId, Value = 1500M, Date = DateTime.Today
        }).ShouldNotHaveAnyValidationErrors();

        var transaction = new PropertyTransactionModelValidator(true).TestValidate(new PropertyTransactionModel
        {
            Value = PropertyTransactionModelValidator.MaxValue + 1, Details = new string('x', 51)
        });
        transaction.ShouldHaveValidationErrorFor(x => x.Id);
        transaction.ShouldHaveValidationErrorFor(x => x.PropertyId);
        transaction.ShouldHaveValidationErrorFor(x => x.CategoryId);
        transaction.ShouldHaveValidationErrorFor(x => x.Date);
        transaction.ShouldHaveValidationErrorFor(x => x.Value);
        transaction.ShouldHaveValidationErrorFor(x => x.Details);
    }
}
