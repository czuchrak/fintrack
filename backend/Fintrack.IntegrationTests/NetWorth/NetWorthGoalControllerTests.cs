using System;
using System.Linq;
using System.Net;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Fintrack.App.Features.NetWorth.Models;
using Fintrack.Database.Entities;
using Fintrack.IntegrationTests.Infrastructure;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Fintrack.IntegrationTests.NetWorth;

public class NetWorthGoalControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/networthgoal";

    private readonly Guid _cash = Guid.NewGuid();
    private readonly Guid _stocks = Guid.NewGuid();
    private readonly Guid _foreignPart = Guid.NewGuid();
    private readonly Guid _goal = Guid.NewGuid();
    private readonly Guid _foreignGoal = Guid.NewGuid();

    public override async ValueTask InitializeAsync()
    {
        await base.InitializeAsync();
        await SeedAsync(c =>
        {
            c.NetWorthParts.AddRange(
                new NetWorthPart { Id = _cash, UserId = UserId, Name = "Cash", Type = "asset", Currency = "PLN", Order = 1 },
                new NetWorthPart { Id = _stocks, UserId = UserId, Name = "Stocks", Type = "asset", Currency = "USD", Order = 2 },
                new NetWorthPart { Id = _foreignPart, UserId = OtherUserId, Name = "Foreign", Type = "asset", Currency = "PLN", Order = 1 });
            c.NetWorthGoals.AddRange(
                new NetWorthGoal
                {
                    Id = _goal, UserId = UserId, Name = "Car", Deadline = new DateTime(2025, 6, 30), Value = 50_000, ReturnRate = 3,
                    GoalParts = [new NetWorthGoalPart { NetWorthPartId = _cash }]
                },
                new NetWorthGoal
                {
                    Id = _foreignGoal, UserId = OtherUserId, Name = "Foreign goal", Deadline = new DateTime(2025, 6, 30),
                    GoalParts = [new NetWorthGoalPart { NetWorthPartId = _foreignPart }]
                });
        });
    }

    private Task<NetWorthGoal> GoalAsync(Guid id)
    {
        return QueryAsync(c => c.NetWorthGoals.Include(x => x.GoalParts).SingleAsync(x => x.Id == id));
    }

    [Fact]
    public async Task Post_CreatesGoal_WithDistinctParts_AndDateOnlyDeadline()
    {
        var response = await User.PostAsJsonAsync(Url, new
        {
            name = "Retirement", deadline = "2040-12-31T15:30:00", value = 1_000_000.50m, returnRate = 7.25m,
            parts = new[] { _cash, _stocks, _cash }
        });

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var goal = await QueryAsync(c => c.NetWorthGoals.Include(x => x.GoalParts).SingleAsync(x => x.Name == "Retirement"));
        goal.UserId.Should().Be(UserId);
        goal.Deadline.Should().Be(new DateTime(2040, 12, 31));
        goal.Value.Should().Be(1_000_000.50m);
        goal.ReturnRate.Should().Be(7.25m);
        goal.GoalParts.Select(x => x.NetWorthPartId).Should().BeEquivalentTo([_cash, _stocks]);
    }

    [Theory]
    [InlineData("", 100, 5, "Name")]
    [InlineData("This name is definitely longer than forty chars", 100, 5, "Name")]
    [InlineData("Goal", -1, 5, "Value")]
    [InlineData("Goal", 10_000_001, 5, "Value")]
    [InlineData("Goal", 100, 100, "ReturnRate")]
    [InlineData("Goal", 100, -101, "ReturnRate")]
    public async Task Post_RejectsInvalidGoal(string name, decimal value, decimal returnRate, string property)
    {
        var response = await User.PostAsJsonAsync(Url, new
        {
            name, value, returnRate, deadline = "2030-01-01", parts = new[] { _cash }
        });

        await response.ShouldBeValidationProblemAsync(property);
    }

    [Fact]
    public async Task Post_RejectsMissingOrForeignParts()
    {
        await (await User.PostAsJsonAsync(Url, new
        {
            name = "Goal", value = 1, returnRate = 1, deadline = "2030-01-01", parts = Array.Empty<Guid>()
        })).ShouldBeValidationProblemAsync("Parts");
        await (await User.PostAsJsonAsync(Url, new
        {
            name = "Goal", value = 1, returnRate = 1, deadline = "2030-01-01", parts = new[] { _cash, _foreignPart }
        })).ShouldBeValidationProblemAsync("Parts");

        (await QueryAsync(c => c.NetWorthGoals.CountAsync(x => x.UserId == UserId))).Should().Be(1);
    }

    [Fact]
    public async Task Put_UpdatesOwnGoal_AndReplacesParts()
    {
        var response = await User.PutAsJsonAsync(Url, new
        {
            id = _goal, name = "Better car", deadline = "2026-01-15", value = 80_000, returnRate = -2.5m,
            parts = new[] { _stocks }
        });

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var goal = await GoalAsync(_goal);
        goal.Should().BeEquivalentTo(new
        {
            Name = "Better car", Deadline = new DateTime(2026, 1, 15), Value = 80_000m, ReturnRate = -2.5m
        });
        goal.GoalParts.Select(x => x.NetWorthPartId).Should().Equal(_stocks);
    }

    [Fact]
    public async Task Put_ReturnsNotFound_ForForeignGoal_AndRequiresId()
    {
        (await User.PutAsJsonAsync(Url, new
        {
            id = _foreignGoal, name = "Hacked", deadline = "2030-01-01", value = 1, returnRate = 1, parts = new[] { _cash }
        })).StatusCode.Should().Be(HttpStatusCode.NotFound);
        await (await User.PutAsJsonAsync(Url, new
        {
            name = "No id", deadline = "2030-01-01", value = 1, returnRate = 1, parts = new[] { _cash }
        })).ShouldBeValidationProblemAsync("Id");

        (await GoalAsync(_foreignGoal)).Name.Should().Be("Foreign goal");
    }

    private object FireGoal(object fire, Guid? id = null)
    {
        return new { id, name = "FIRE", returnRate = 5, parts = new[] { _stocks }, fire };
    }

    [Fact]
    public async Task FireGoal_IsCreatedReadAndUpdated()
    {
        await (await User.PostAsJsonAsync(Url, FireGoal(new
        {
            monthlyNeed = 10_000, monthlyDeposit = 4_710, withdrawalRate = 3.5m, leanPercent = 70, fatPercent = 150,
            partTimeIncome = 4_000, partTimeUntilYear = 2055, retirementYear = 2053, mainTarget = "classic"
        }))).ShouldHaveStatusAsync(HttpStatusCode.OK);

        var goals = (await GetAsync<NetWorthModel>(User, "api/networth")).Goals.ToList();
        goals.Single(x => x.Id == _goal).Fire.Should().BeNull();
        var created = goals.Single(x => x.Name == "FIRE");
        created.Deadline.Should().BeNull();
        created.Fire.Should().BeEquivalentTo(new NetWorthGoalFireModel
        {
            MonthlyNeed = 10_000, MonthlyDeposit = 4_710, WithdrawalRate = 3.5m, LeanPercent = 70, FatPercent = 150,
            PartTimeIncome = 4_000, PartTimeUntilYear = 2055, RetirementYear = 2053, MainTarget = "classic"
        });

        await (await User.PutAsJsonAsync(Url, FireGoal(new
        {
            monthlyNeed = 8_000, monthlyDeposit = 0, lastsUntilYear = 2085, retirementReturnRate = 2,
            leanPercent = 60, fatPercent = 200, mainTarget = "fat"
        }, created.Id))).ShouldHaveStatusAsync(HttpStatusCode.OK);

        var updated = (await GetAsync<NetWorthModel>(User, "api/networth")).Goals.Single(x => x.Name == "FIRE");
        updated.Fire.Should().BeEquivalentTo(new NetWorthGoalFireModel
        {
            MonthlyNeed = 8_000, MonthlyDeposit = 0, LastsUntilYear = 2085, RetirementReturnRate = 2,
            LeanPercent = 60, FatPercent = 200, MainTarget = "fat"
        });
    }

    [Theory]
    [InlineData(0, 3.5, null, null, "classic", "Fire.MonthlyNeed")]
    [InlineData(1000, null, null, null, "classic", "Fire.WithdrawalRate")]
    [InlineData(1000, 0.0, null, null, "classic", "Fire.WithdrawalRate")]
    [InlineData(1000, 3.5, 2085, null, "classic", "Fire.WithdrawalRate")]
    [InlineData(1000, null, 2085, null, "classic", "Fire.RetirementReturnRate")]
    [InlineData(1000, 3.5, null, 4000, "classic", "Fire.PartTimeUntilYear")]
    [InlineData(1000, 3.5, null, null, "barista", "Fire.PartTimeIncome")]
    [InlineData(1000, 3.5, null, null, "coast", "Fire.RetirementYear")]
    [InlineData(1000, 3.5, null, null, "other", "Fire.MainTarget")]
    public async Task Post_RejectsInvalidFireGoal(int monthlyNeed, double? withdrawalRate, int? lastsUntilYear,
        int? partTimeIncome, string mainTarget, string property)
    {
        var response = await User.PostAsJsonAsync(Url, FireGoal(new
        {
            monthlyNeed, withdrawalRate, lastsUntilYear, partTimeIncome, mainTarget, leanPercent = 70, fatPercent = 150
        }));

        await response.ShouldBeValidationProblemAsync(property);
    }

    [Fact]
    public async Task Post_RequiresDeadline_ForStandardGoal()
    {
        await (await User.PostAsJsonAsync(Url, new
        {
            name = "Goal", value = 1, returnRate = 1, parts = new[] { _cash }
        })).ShouldBeValidationProblemAsync("Deadline");
    }

    [Fact]
    public async Task Delete_RemovesOwnGoal_ButKeepsParts()
    {
        await (await User.DeleteAsync($"{Url}?id={_goal}")).ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await QueryAsync(c => c.NetWorthGoals.AnyAsync(x => x.Id == _goal))).Should().BeFalse();
        (await QueryAsync(c => c.NetWorthGoalParts.AnyAsync(x => x.NetWorthGoalId == _goal))).Should().BeFalse();
        (await QueryAsync(c => c.NetWorthParts.AnyAsync(x => x.Id == _cash))).Should().BeTrue();
    }

    [Fact]
    public async Task Delete_ReturnsNotFound_ForForeignOrUnknownGoal()
    {
        (await User.DeleteAsync($"{Url}?id={_foreignGoal}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await User.DeleteAsync($"{Url}?id={Guid.NewGuid()}")).StatusCode.Should().Be(HttpStatusCode.NotFound);

        (await QueryAsync(c => c.NetWorthGoals.CountAsync())).Should().Be(2);
    }
}
