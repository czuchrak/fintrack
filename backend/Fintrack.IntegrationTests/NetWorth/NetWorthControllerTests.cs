using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Threading.Tasks;
using Fintrack.App.Features.NetWorth.Models;
using Fintrack.Database.Entities;
using Fintrack.IntegrationTests.Infrastructure;
using FluentAssertions;
using Xunit;

namespace Fintrack.IntegrationTests.NetWorth;

public class NetWorthControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/networth";

    [Fact]
    public async Task Get_ReturnsEmptyNetWorth_ForNewUser()
    {
        var result = await GetAsync<NetWorthModel>(User, Url);

        result.Parts.Should().BeEmpty();
        result.Entries.Should().BeEmpty();
        result.Goals.Should().BeEmpty();
        result.Rates.Should().BeEmpty();
    }

    [Fact]
    public async Task Get_ReturnsOwnPartsEntriesGoalsAndUsedRates_Only()
    {
        var cash = Guid.NewGuid();
        var dollars = Guid.NewGuid();
        var foreign = Guid.NewGuid();
        await SeedAsync(c =>
        {
            c.NetWorthParts.AddRange(
                new NetWorthPart { Id = dollars, UserId = UserId, Name = "Dollars", Type = "asset", Currency = "USD", Order = 2, IsVisible = true, Icon = "wallet" },
                new NetWorthPart { Id = cash, UserId = UserId, Name = "Cash", Type = "asset", Currency = "PLN", Order = 1, IsVisible = true },
                new NetWorthPart { Id = foreign, UserId = OtherUserId, Name = "Foreign", Type = "asset", Currency = "EUR", Order = 1 });
            c.NetWorthEntries.Add(new NetWorthEntry
            {
                UserId = UserId, Date = new DateTime(2022, 1, 31), ExchangeRateDate = DatabaseFixture.RateDate,
                EntryParts = [new NetWorthEntryPart { NetWorthPartId = cash, Value = 100.5m }, new NetWorthEntryPart { NetWorthPartId = dollars, Value = 10 }]
            });
            c.NetWorthEntries.Add(new NetWorthEntry
            {
                UserId = OtherUserId, Date = new DateTime(2022, 1, 31), ExchangeRateDate = DatabaseFixture.RateDate,
                EntryParts = [new NetWorthEntryPart { NetWorthPartId = foreign, Value = 5 }]
            });
            c.NetWorthGoals.Add(new NetWorthGoal
            {
                UserId = UserId, Name = "House", Deadline = new DateTime(2030, 1, 1), Value = 1000, ReturnRate = 5,
                GoalParts = [new NetWorthGoalPart { NetWorthPartId = cash }]
            });
        });

        var result = await GetAsync<NetWorthModel>(User, Url);

        result.Parts.Select(x => x.Name).Should().Equal("Cash", "Dollars");
        result.Parts.Last().Icon.Should().Be("wallet");
        var entry = result.Entries.Should().ContainSingle().Subject;
        entry.Date.Should().Be("2022-01-31");
        entry.ExchangeRateDate.Should().Be(DatabaseFixture.RateDate);
        entry.PartValues.Should().BeEquivalentTo(new Dictionary<string, decimal>
        {
            [cash.ToString()] = 100.5m,
            [dollars.ToString()] = 10
        });
        var goal = result.Goals.Should().ContainSingle().Subject;
        goal.Name.Should().Be("House");
        goal.Parts.Should().Equal(cash);
        result.Rates.Should().ContainSingle(x => x.Currency == "USD" && x.Rate == 4 && x.Date == DatabaseFixture.RateDate);
    }

    [Fact]
    public async Task Get_RequiresAuthenticatedVerifiedUser()
    {
        (await Anonymous.GetAsync(Url)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await UnverifiedUser.GetAsync(Url)).StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }
}
