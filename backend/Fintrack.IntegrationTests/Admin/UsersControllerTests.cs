using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Fintrack.App.Features.Admin.Models;
using Fintrack.Database.Entities;
using Fintrack.IntegrationTests.Infrastructure;
using FluentAssertions;
using Xunit;

namespace Fintrack.IntegrationTests.Admin;

public class UsersControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/admin/users";

    [Fact]
    public async Task Get_ReturnsAllUsersWithDataCounts()
    {
        var part = Guid.NewGuid();
        await SeedAsync(c =>
        {
            c.Users.Single(x => x.Id == OtherUserId).NewsEmailEnabled = false;
            c.NetWorthParts.AddRange(
                new NetWorthPart { Id = part, UserId = UserId, Name = "Cash", Type = "asset", Currency = "PLN", Order = 1 },
                new NetWorthPart { UserId = UserId, Name = "Loan", Type = "liability", Currency = "PLN", Order = 2 });
            c.NetWorthEntries.AddRange(
                new NetWorthEntry { UserId = UserId, Date = new DateTime(2022, 1, 31), ExchangeRateDate = DatabaseFixture.RateDate },
                new NetWorthEntry { UserId = UserId, Date = new DateTime(2022, 2, 28), ExchangeRateDate = DatabaseFixture.RateDate },
                new NetWorthEntry { UserId = UserId, Date = new DateTime(2022, 3, 31), ExchangeRateDate = DatabaseFixture.RateDate });
            c.NetWorthGoals.Add(new NetWorthGoal { UserId = UserId, Name = "Goal", Deadline = new DateTime(2030, 1, 1) });
            c.Properties.Add(new Database.Entities.Property { UserId = OtherUserId, Name = "Flat", IsActive = true });
        });

        var result = await GetAsync<List<UserModel>>(Admin, Url);

        result.Should().HaveCount(3);
        result.Single(x => x.Id == UserId).Should().BeEquivalentTo(new
        {
            Name = UserId, PartsCount = 2, EntriesCount = 3, GoalsCount = 1, PropertiesCount = 0,
            NewMonthEmailEnabled = true, NewsEmailEnabled = true
        });
        result.Single(x => x.Id == OtherUserId).Should().BeEquivalentTo(new
        {
            PartsCount = 0, EntriesCount = 0, GoalsCount = 0, PropertiesCount = 1, NewsEmailEnabled = false
        });
    }
}
