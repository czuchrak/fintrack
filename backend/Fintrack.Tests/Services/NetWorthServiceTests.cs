using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Fintrack.App.Common;
using Fintrack.App.Features.NetWorth;
using Fintrack.App.Features.NetWorth.Models;
using Fintrack.Database.Entities;
using FluentAssertions;
using FluentValidation;
using FluentValidation.TestHelper;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Fintrack.Tests.Services;

public class NetWorthServiceTests : TestBase
{
    private static readonly Guid PartId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B4");
    private static readonly Guid SecondPartId = new("3CEA445A-A9D7-4711-AF85-8CC37B1EEBD1");
    private static readonly Guid OtherUserPartId = new("0A1B2C3D-0000-0000-0000-000000000001");
    private static readonly Guid EntryId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B5");
    private static readonly Guid GoalId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B6");
    private static readonly Guid MissingId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B0");

    private async Task InitializeAsync()
    {
        await using var context = CreateContext();

        context.NetWorthParts.AddRange(
            new NetWorthPart
            {
                Id = PartId, Name = "Cash", Type = "asset", Currency = "PLN", IsVisible = true, UserId = UserId,
                Order = 1
            },
            new NetWorthPart
            {
                Id = SecondPartId, Name = "Investments", Type = "asset", Currency = "USD", IsVisible = true,
                UserId = UserId, Order = 2
            },
            new NetWorthPart
            {
                Id = OtherUserPartId, Name = "Foreign", Type = "asset", Currency = "PLN", IsVisible = true,
                UserId = OtherUserId, Order = 1
            });

        context.NetWorthEntries.Add(new NetWorthEntry
        {
            Id = EntryId,
            UserId = UserId,
            Date = DateTime.Parse("2022-01-01"),
            ExchangeRateDate = DateTime.Parse("2022-01-01"),
            EntryParts = new List<NetWorthEntryPart> { new() { NetWorthPartId = PartId, Value = 1000M } }
        });

        context.NetWorthGoals.Add(new NetWorthGoal
        {
            Id = GoalId,
            UserId = UserId,
            Name = "Original Goal",
            Value = 10000M,
            ReturnRate = 7M,
            Deadline = DateTime.Now.AddYears(1),
            GoalParts = new List<NetWorthGoalPart> { new() { NetWorthPartId = SecondPartId } }
        });

        context.ExchangeRates.AddRange(
            new ExchangeRate { Currency = "USD", Date = DateTime.Parse("2022-01-01"), Rate = 4.0M },
            new ExchangeRate { Currency = "EUR", Date = DateTime.Parse("2022-01-01"), Rate = 4.5M });

        await context.SaveChangesAsync();
    }

    [Fact]
    public async Task GetAsync_ReturnsCompleteModel()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var result = await new NetWorthService(context).GetAsync(UserId);

        result.Parts.Select(x => x.Name).Should().Equal("Cash", "Investments");
        result.Entries.Should().ContainSingle().Which.Date.Should().Be("2022-01-01");
        result.Goals.Should().ContainSingle().Which.Name.Should().Be("Original Goal");
        result.Rates.Should().ContainSingle(x => x.Currency == "USD");
    }

    [Fact]
    public async Task GetAsync_ReturnsUsdRateWithoutUsdParts()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        await context.NetWorthParts.Where(x => x.UserId == UserId).ForEachAsync(x => x.Currency = "PLN");
        await context.SaveChangesAsync();

        var result = await new NetWorthService(context).GetAsync(UserId);

        result.Rates.Should().ContainSingle().Which.Currency.Should().Be("USD");
    }

    [Fact]
    public async Task GetAsync_ReturnsEmptyForNewUser()
    {
        await using var context = CreateContext();

        var result = await new NetWorthService(context).GetAsync("new-user-id");

        result.Parts.Should().BeEmpty();
        result.Entries.Should().BeEmpty();
        result.Goals.Should().BeEmpty();
        result.Rates.Should().BeEmpty();
    }

    [Fact]
    public async Task AddEntryAsync_AddsEntryAndSkipsZeroValues()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await new NetWorthService(context).AddEntryAsync(UserId, new NetWorthEntryModel
        {
            Date = "2022-02-01",
            PartValues = new Dictionary<string, decimal>
            {
                { PartId.ToString(), 1000M },
                { SecondPartId.ToString(), 0M }
            }
        });

        var entry = await context.NetWorthEntries.Include(x => x.EntryParts)
            .SingleAsync(x => x.Date == DateTime.Parse("2022-02-01"));
        entry.UserId.Should().Be(UserId);
        entry.ExchangeRateDate.Should().Be(DateTime.Parse("2022-01-01"));
        entry.EntryParts.Should().ContainSingle().Which.Should()
            .BeEquivalentTo(new { NetWorthPartId = PartId, Value = 1000M });
    }

    [Fact]
    public async Task AddEntryAsync_RejectsPartOfAnotherUser()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var act = () => new NetWorthService(context).AddEntryAsync(UserId, new NetWorthEntryModel
        {
            Date = "2022-02-01",
            PartValues = new Dictionary<string, decimal> { { OtherUserPartId.ToString(), 50M } }
        });

        await act.Should().ThrowAsync<ValidationException>();
        (await context.NetWorthEntries.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task UpdateEntryAsync_UpdatesValues()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await new NetWorthService(context).UpdateEntryAsync(UserId, new NetWorthEntryModel
        {
            Id = EntryId,
            PartValues = new Dictionary<string, decimal> { { PartId.ToString(), 2000M } }
        });

        var entry = await context.NetWorthEntries.Include(x => x.EntryParts).SingleAsync(x => x.Id == EntryId);
        entry.EntryParts.Should().ContainSingle().Which.Value.Should().Be(2000M);
    }

    [Fact]
    public async Task UpdateEntryAsync_RejectsPartOfAnotherUser()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var act = () => new NetWorthService(context).UpdateEntryAsync(UserId, new NetWorthEntryModel
        {
            Id = EntryId,
            PartValues = new Dictionary<string, decimal> { { OtherUserPartId.ToString(), 2000M } }
        });

        await act.Should().ThrowAsync<ValidationException>();
    }

    [Fact]
    public async Task UpdateEntryAsync_ThrowsNotFound_WhenEntryBelongsToAnotherUser()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var act = () => new NetWorthService(context).UpdateEntryAsync(OtherUserId, new NetWorthEntryModel
        {
            Id = EntryId,
            PartValues = new Dictionary<string, decimal>()
        });

        await act.Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task RemoveEntryAsync_RemovesEntry()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await new NetWorthService(context).RemoveEntryAsync(UserId, EntryId);

        (await context.NetWorthEntries.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task RemoveEntryAsync_ThrowsNotFound_WhenEntryDoesNotExist()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var act = () => new NetWorthService(context).RemoveEntryAsync(UserId, MissingId);

        await act.Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task AddPartAsync_AddsPartWithNextOrder()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await new NetWorthService(context).AddPartAsync(UserId, new NetWorthPartModel
        {
            Name = "Car", Type = "asset", Currency = "PLN", IsVisible = true
        });

        var part = await context.NetWorthParts.SingleAsync(x => x.Name == "Car");
        part.UserId.Should().Be(UserId);
        part.Order.Should().Be(3);
        part.IsVisible.Should().BeTrue();
    }

    [Fact]
    public async Task PartIcon_IsStoredUpdatedClearedAndReturned()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = new NetWorthService(context);

        await service.AddPartAsync(UserId, new NetWorthPartModel
        {
            Name = "Car", Type = "asset", Currency = "PLN", IsVisible = true, Icon = "car"
        });
        var id = (await context.NetWorthParts.SingleAsync(x => x.Name == "Car")).Id;
        (await service.GetAsync(UserId)).Parts.Single(x => x.Id == id).Icon.Should().Be("car");

        await service.UpdatePartAsync(UserId, new NetWorthPartModel
        {
            Id = id, Name = "Car", Type = "asset", Currency = "PLN", IsVisible = true, Icon = "piggy-bank"
        });
        (await context.NetWorthParts.SingleAsync(x => x.Id == id)).Icon.Should().Be("piggy-bank");

        await service.UpdatePartAsync(UserId, new NetWorthPartModel
        {
            Id = id, Name = "Car", Type = "asset", Currency = "PLN", IsVisible = true, Icon = null
        });
        (await context.NetWorthParts.SingleAsync(x => x.Id == id)).Icon.Should().BeNull();
    }

    [Theory]
    [InlineData("")]
    [InlineData("Car")]
    [InlineData("1car")]
    [InlineData("car icon")]
    [InlineData("<script>")]
    [InlineData("a-very-long-icon-name-over-thirty")]
    public async Task AddPartAsync_RejectsInvalidIcon(string icon)
    {
        await using var context = CreateContext();

        var act = () => new NetWorthService(context).AddPartAsync(UserId, new NetWorthPartModel
        {
            Name = "Car", Type = "asset", Currency = "PLN", Icon = icon
        });

        await act.Should().ThrowAsync<ValidationException>();
    }

    [Fact]
    public async Task AddPartAsync_StartsOrderAtOne_ForFirstPart()
    {
        await using var context = CreateContext();

        await new NetWorthService(context).AddPartAsync(UserId, new NetWorthPartModel
        {
            Name = "Cash", Type = "asset", Currency = "PLN"
        });

        (await context.NetWorthParts.SingleAsync()).Order.Should().Be(1);
    }

    [Fact]
    public async Task AddPartAsync_RejectsUnknownCurrency()
    {
        await using var context = CreateContext();

        var act = () => new NetWorthService(context).AddPartAsync(UserId, new NetWorthPartModel
        {
            Name = "Cash", Type = "asset", Currency = "XYZ"
        });

        await act.Should().ThrowAsync<ValidationException>();
    }

    [Fact]
    public async Task UpdatePartAsync_UpdatesPart()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await new NetWorthService(context).UpdatePartAsync(UserId, new NetWorthPartModel
        {
            Id = PartId, Name = "Renamed", Type = "liability", Currency = "PLN", IsVisible = false
        });

        var part = await context.NetWorthParts.SingleAsync(x => x.Id == PartId);
        part.Name.Should().Be("Renamed");
        part.Type.Should().Be("liability");
        part.IsVisible.Should().BeFalse();
    }

    [Fact]
    public async Task UpdatePartAsync_ThrowsNotFound_ForPartOfAnotherUser()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var act = () => new NetWorthService(context).UpdatePartAsync(UserId, new NetWorthPartModel
        {
            Id = OtherUserPartId, Name = "Hijack", Type = "asset", Currency = "PLN"
        });

        await act.Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task RemovePartAsync_RemovesPartReordersAndRemovesSinglePartGoals()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await new NetWorthService(context).RemovePartAsync(UserId, PartId);

        var parts = await context.NetWorthParts.Where(x => x.UserId == UserId).ToListAsync();
        parts.Should().ContainSingle().Which.Order.Should().Be(1);
        (await context.NetWorthGoals.CountAsync()).Should().Be(1);

        await new NetWorthService(context).RemovePartAsync(UserId, SecondPartId);

        (await context.NetWorthParts.CountAsync(x => x.UserId == UserId)).Should().Be(0);
        (await context.NetWorthEntries.CountAsync(x => x.UserId == UserId)).Should().Be(0);
        (await context.NetWorthGoals.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task RemovePartAsync_ThrowsNotFound_WhenPartDoesNotExist()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var act = () => new NetWorthService(context).RemovePartAsync(UserId, MissingId);

        await act.Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task ChangePartsOrderAsync_ChangesOrder()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await new NetWorthService(context).ChangePartsOrderAsync(UserId, [SecondPartId, PartId]);

        var parts = await context.NetWorthParts.Where(x => x.UserId == UserId).OrderBy(x => x.Order).ToListAsync();
        parts.Select(x => x.Id).Should().Equal(SecondPartId, PartId);
    }

    [Fact]
    public async Task ChangePartsOrderAsync_ThrowsNotFound_ForUnknownOrForeignPart()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = new NetWorthService(context);

        await FluentActions.Awaiting(() => service.ChangePartsOrderAsync(UserId, [MissingId, PartId]))
            .Should().ThrowAsync<NotFoundException>();
        await FluentActions.Awaiting(() => service.ChangePartsOrderAsync(UserId, [OtherUserPartId]))
            .Should().ThrowAsync<NotFoundException>();
        await FluentActions.Awaiting(() => service.ChangePartsOrderAsync(UserId, []))
            .Should().ThrowAsync<ValidationException>();
    }

    [Fact]
    public async Task AddGoalAsync_AddsGoal()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await new NetWorthService(context).AddGoalAsync(UserId, new NetWorthGoalModel
        {
            Name = "Test Goal",
            Value = 10000M,
            ReturnRate = 7.5M,
            Deadline = DateTime.Now.AddYears(1),
            Parts = [PartId]
        });

        var goal = await context.NetWorthGoals.Include(x => x.GoalParts).SingleAsync(x => x.Name == "Test Goal");
        goal.UserId.Should().Be(UserId);
        goal.Value.Should().Be(10000M);
        goal.ReturnRate.Should().Be(7.5M);
        goal.GoalParts.Should().ContainSingle().Which.NetWorthPartId.Should().Be(PartId);
    }

    [Fact]
    public async Task AddGoalAsync_RejectsPartOfAnotherUser()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        var act = () => new NetWorthService(context).AddGoalAsync(UserId, new NetWorthGoalModel
        {
            Name = "Goal", Value = 1, Deadline = DateTime.Now.AddYears(1), Parts = [OtherUserPartId]
        });

        await act.Should().ThrowAsync<ValidationException>();
    }

    [Fact]
    public async Task UpdateGoalAsync_UpdatesGoal()
    {
        await InitializeAsync();
        await using var context = CreateContext();

        await new NetWorthService(context).UpdateGoalAsync(UserId, new NetWorthGoalModel
        {
            Id = GoalId,
            Name = "Updated Goal",
            Value = 15000M,
            ReturnRate = 8M,
            Deadline = DateTime.Now.AddYears(2),
            Parts = [PartId]
        });

        var goal = await context.NetWorthGoals.Include(x => x.GoalParts).SingleAsync(x => x.Id == GoalId);
        goal.Name.Should().Be("Updated Goal");
        goal.Value.Should().Be(15000M);
        goal.ReturnRate.Should().Be(8M);
        goal.GoalParts.Should().ContainSingle().Which.NetWorthPartId.Should().Be(PartId);
    }

    [Fact]
    public async Task UpdateGoalAsync_RejectsForeignPart_AndThrowsNotFoundForMissingGoal()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = new NetWorthService(context);

        await FluentActions.Awaiting(() => service.UpdateGoalAsync(UserId, new NetWorthGoalModel
            {
                Id = GoalId, Name = "Goal", Deadline = DateTime.Now.AddYears(1), Parts = [OtherUserPartId]
            }))
            .Should().ThrowAsync<ValidationException>();

        await FluentActions.Awaiting(() => service.UpdateGoalAsync(UserId, new NetWorthGoalModel
            {
                Id = MissingId, Name = "Goal", Deadline = DateTime.Now.AddYears(1), Parts = [PartId]
            }))
            .Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task RemoveGoalAsync_RemovesGoal_AndThrowsNotFoundForMissingGoal()
    {
        await InitializeAsync();
        await using var context = CreateContext();
        var service = new NetWorthService(context);

        await service.RemoveGoalAsync(UserId, GoalId);
        (await context.NetWorthGoals.CountAsync()).Should().Be(0);

        await FluentActions.Awaiting(() => service.RemoveGoalAsync(UserId, GoalId))
            .Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public void EntryValidator_ValidatesFields()
    {
        var valid = new NetWorthEntryModelValidator(false).TestValidate(new NetWorthEntryModel
        {
            Date = "2022-01-01", PartValues = new Dictionary<string, decimal> { { PartId.ToString(), 5M } }
        });
        valid.ShouldNotHaveAnyValidationErrors();

        var invalid = new NetWorthEntryModelValidator(false).TestValidate(new NetWorthEntryModel
        {
            Date = "not-a-date",
            PartValues = new Dictionary<string, decimal> { { "not-a-guid", NetWorthEntryModelValidator.MaxValue + 1 } }
        });
        invalid.ShouldHaveValidationErrorFor(x => x.Date);
        invalid.Errors.Should().Contain(x => x.ErrorMessage == "Invalid part id.");
        invalid.Errors.Should().Contain(x => x.PropertyName.EndsWith("Value"));

        var update = new NetWorthEntryModelValidator(true).TestValidate(new NetWorthEntryModel());
        update.ShouldHaveValidationErrorFor(x => x.Id);
        update.ShouldHaveValidationErrorFor(x => x.PartValues);
    }

    [Fact]
    public void PartValidator_ValidatesFields()
    {
        new NetWorthPartModelValidator(false)
            .TestValidate(new NetWorthPartModel { Name = "Test", Type = "Asset", Currency = "PLN" })
            .ShouldNotHaveAnyValidationErrors();

        var result = new NetWorthPartModelValidator(true)
            .TestValidate(new NetWorthPartModel { Name = new string('a', 41), Type = "other", Currency = "PL" });
        result.ShouldHaveValidationErrorFor(x => x.Id);
        result.ShouldHaveValidationErrorFor(x => x.Name);
        result.ShouldHaveValidationErrorFor(x => x.Type);
        result.ShouldHaveValidationErrorFor(x => x.Currency);
    }

    [Fact]
    public void GoalValidator_ValidatesFields()
    {
        new NetWorthGoalModelValidator(false).TestValidate(new NetWorthGoalModel
        {
            Name = "Goal", Value = 10000M, ReturnRate = 7.5M, Deadline = DateTime.Now.AddYears(1), Parts = [PartId]
        }).ShouldNotHaveAnyValidationErrors();

        var result = new NetWorthGoalModelValidator(true).TestValidate(new NetWorthGoalModel
        {
            Value = 10_000_001M, ReturnRate = 100M
        });
        result.ShouldHaveValidationErrorFor(x => x.Id);
        result.ShouldHaveValidationErrorFor(x => x.Name);
        result.ShouldHaveValidationErrorFor(x => x.Parts);
        result.ShouldHaveValidationErrorFor(x => x.Deadline);
        result.ShouldHaveValidationErrorFor(x => x.Value);
        result.ShouldHaveValidationErrorFor(x => x.ReturnRate);
    }
}
