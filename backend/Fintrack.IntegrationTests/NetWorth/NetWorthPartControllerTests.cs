using System;
using System.Linq;
using System.Net;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Fintrack.Database.Entities;
using Fintrack.IntegrationTests.Infrastructure;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Fintrack.IntegrationTests.NetWorth;

public class NetWorthPartControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/networthpart";

    private readonly Guid _first = Guid.NewGuid();
    private readonly Guid _second = Guid.NewGuid();
    private readonly Guid _third = Guid.NewGuid();
    private readonly Guid _foreign = Guid.NewGuid();

    private Task SeedPartsAsync()
    {
        return SeedAsync(c => c.NetWorthParts.AddRange(
            new NetWorthPart { Id = _first, UserId = UserId, Name = "First", Type = "asset", Currency = "PLN", Order = 1, IsVisible = true },
            new NetWorthPart { Id = _second, UserId = UserId, Name = "Second", Type = "liability", Currency = "USD", Order = 2, IsVisible = true },
            new NetWorthPart { Id = _third, UserId = UserId, Name = "Third", Type = "asset", Currency = "EUR", Order = 3, IsVisible = false },
            new NetWorthPart { Id = _foreign, UserId = OtherUserId, Name = "Foreign", Type = "asset", Currency = "PLN", Order = 1 }));
    }

    private Task<NetWorthPart[]> UserPartsAsync()
    {
        return QueryAsync(c => c.NetWorthParts.Where(x => x.UserId == UserId).OrderBy(x => x.Order).ToArrayAsync());
    }

    [Fact]
    public async Task Post_CreatesPart_AppendedAtTheEnd()
    {
        await SeedPartsAsync();

        var response = await User.PostAsJsonAsync(Url,
            new { name = "Savings", type = "asset", currency = "USD", isVisible = true, order = 99, icon = "piggy-bank" });

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var created = (await UserPartsAsync()).Last();
        created.Should().BeEquivalentTo(new
        {
            Name = "Savings", Type = "asset", Currency = "USD", IsVisible = true, Order = 4, Icon = "piggy-bank"
        });
    }

    [Fact]
    public async Task Post_FirstPart_GetsOrderOne_AndNullIcon()
    {
        await (await User.PostAsJsonAsync(Url, new { name = "Cash", type = "liability", currency = "PLN", isVisible = false }))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);

        var part = (await UserPartsAsync()).Should().ContainSingle().Subject;
        part.Order.Should().Be(1);
        part.Type.Should().Be("liability");
        part.IsVisible.Should().BeFalse();
        part.Icon.Should().BeNull();
    }

    [Theory]
    [InlineData("", "asset", "PLN", null, "Name")]
    [InlineData("This name is definitely longer than forty chars", "asset", "PLN", null, "Name")]
    [InlineData("Cash", "other", "PLN", null, "Type")]
    [InlineData("Cash", "asset", "PL", null, "Currency")]
    [InlineData("Cash", "asset", "GBP", null, "Currency")]
    [InlineData("Cash", "asset", "PLN", "Bad Icon", "Icon")]
    public async Task Post_RejectsInvalidPart(string name, string type, string currency, string? icon, string property)
    {
        var response = await User.PostAsJsonAsync(Url, new { name, type, currency, isVisible = true, icon });

        await response.ShouldBeValidationProblemAsync(property);
        (await UserPartsAsync()).Should().BeEmpty();
    }

    [Fact]
    public async Task Put_UpdatesOwnPart_ButKeepsCurrencyAndOrder()
    {
        await SeedPartsAsync();

        var response = await User.PutAsJsonAsync(Url, new
        {
            id = _first, name = "Renamed", type = "liability", currency = "EUR", isVisible = false, order = 3, icon = "car"
        });

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        (await UserPartsAsync()).First().Should().BeEquivalentTo(new
        {
            Id = _first, Name = "Renamed", Type = "liability", Currency = "PLN", IsVisible = false, Order = 1, Icon = "car"
        });
    }

    [Fact]
    public async Task Put_ReturnsNotFound_ForForeignOrUnknownPart()
    {
        await SeedPartsAsync();

        foreach (var id in new[] { _foreign, Guid.NewGuid() })
            await (await User.PutAsJsonAsync(Url, new { id, name = "Hacked", type = "asset", currency = "PLN" }))
                .ShouldHaveStatusAsync(HttpStatusCode.NotFound);

        (await QueryAsync(c => c.NetWorthParts.SingleAsync(x => x.Id == _foreign))).Name.Should().Be("Foreign");
    }

    [Fact]
    public async Task Put_RequiresId()
    {
        await (await User.PutAsJsonAsync(Url, new { name = "Cash", type = "asset", currency = "PLN" }))
            .ShouldBeValidationProblemAsync("Id");
    }

    [Fact]
    public async Task Delete_RemovesPart_ReordersRemaining_AndDropsGoalsBasedOnlyOnIt()
    {
        await SeedPartsAsync();
        await SeedAsync(c =>
        {
            c.NetWorthEntries.Add(new NetWorthEntry
            {
                UserId = UserId, Date = new DateTime(2022, 1, 31), ExchangeRateDate = DatabaseFixture.RateDate,
                EntryParts = [new NetWorthEntryPart { NetWorthPartId = _first, Value = 1 }, new NetWorthEntryPart { NetWorthPartId = _second, Value = 2 }]
            });
            c.NetWorthGoals.AddRange(
                new NetWorthGoal { UserId = UserId, Name = "Only first", Deadline = new DateTime(2030, 1, 1), GoalParts = [new NetWorthGoalPart { NetWorthPartId = _first }] },
                new NetWorthGoal { UserId = UserId, Name = "Mixed", Deadline = new DateTime(2030, 1, 1), GoalParts = [new NetWorthGoalPart { NetWorthPartId = _first }, new NetWorthGoalPart { NetWorthPartId = _second }] });
        });

        await (await User.DeleteAsync($"{Url}?id={_first}")).ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await UserPartsAsync()).Select(x => (x.Id, x.Order)).Should().Equal((_second, 1), (_third, 2));
        (await QueryAsync(c => c.NetWorthGoals.Select(x => x.Name).ToListAsync())).Should().Equal("Mixed");
        (await QueryAsync(c => c.NetWorthGoalParts.CountAsync())).Should().Be(1);
        var entry = await QueryAsync(c => c.NetWorthEntries.Include(x => x.EntryParts).SingleAsync());
        entry.EntryParts.Select(x => x.NetWorthPartId).Should().Equal(_second);
    }

    [Fact]
    public async Task Delete_LastPart_RemovesAllEntries()
    {
        await SeedAsync(c =>
        {
            c.NetWorthParts.Add(new NetWorthPart { Id = _first, UserId = UserId, Name = "Only", Type = "asset", Currency = "PLN", Order = 1 });
            c.NetWorthEntries.Add(new NetWorthEntry { UserId = UserId, Date = new DateTime(2022, 1, 31), ExchangeRateDate = DatabaseFixture.RateDate });
        });

        await (await User.DeleteAsync($"{Url}?id={_first}")).ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await QueryAsync(c => c.NetWorthEntries.CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Delete_ReturnsNotFound_ForForeignOrUnknownPart()
    {
        await SeedPartsAsync();

        (await User.DeleteAsync($"{Url}?id={_foreign}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await User.DeleteAsync($"{Url}?id={Guid.NewGuid()}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await QueryAsync(c => c.NetWorthParts.CountAsync())).Should().Be(4);
    }

    [Fact]
    public async Task Order_ChangesOrderOfOwnParts()
    {
        await SeedPartsAsync();

        await (await User.PostAsJsonAsync($"{Url}/order", new[] { _third, _first, _second }))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await UserPartsAsync()).Select(x => x.Id).Should().Equal(_third, _first, _second);
    }

    [Fact]
    public async Task Order_RejectsEmptyList_AndForeignParts()
    {
        await SeedPartsAsync();

        await (await User.PostAsJsonAsync($"{Url}/order", Array.Empty<Guid>())).ShouldBeValidationProblemAsync("PartIds");
        (await User.PostAsJsonAsync($"{Url}/order", new[] { _foreign, _first })).StatusCode
            .Should().Be(HttpStatusCode.NotFound);

        (await UserPartsAsync()).Select(x => x.Id).Should().Equal(_first, _second, _third);
        (await QueryAsync(c => c.NetWorthParts.SingleAsync(x => x.Id == _foreign))).Order.Should().Be(1);
    }
}
