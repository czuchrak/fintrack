using System;
using System.Collections.Generic;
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

public class NetWorthEntryControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/networthentry";

    private readonly Guid _cash = Guid.NewGuid();
    private readonly Guid _loan = Guid.NewGuid();
    private readonly Guid _foreignPart = Guid.NewGuid();
    private readonly Guid _entry = Guid.NewGuid();
    private readonly Guid _foreignEntry = Guid.NewGuid();

    public override async ValueTask InitializeAsync()
    {
        await base.InitializeAsync();
        await SeedAsync(c =>
        {
            c.NetWorthParts.AddRange(
                new NetWorthPart { Id = _cash, UserId = UserId, Name = "Cash", Type = "asset", Currency = "PLN", Order = 1 },
                new NetWorthPart { Id = _loan, UserId = UserId, Name = "Loan", Type = "liability", Currency = "USD", Order = 2 },
                new NetWorthPart { Id = _foreignPart, UserId = OtherUserId, Name = "Foreign", Type = "asset", Currency = "PLN", Order = 1 });
            c.NetWorthEntries.AddRange(
                new NetWorthEntry
                {
                    Id = _entry, UserId = UserId, Date = new DateTime(2022, 2, 28), ExchangeRateDate = DatabaseFixture.RateDate,
                    EntryParts = [new NetWorthEntryPart { NetWorthPartId = _cash, Value = 10 }]
                },
                new NetWorthEntry
                {
                    Id = _foreignEntry, UserId = OtherUserId, Date = new DateTime(2022, 2, 28), ExchangeRateDate = DatabaseFixture.RateDate,
                    EntryParts = [new NetWorthEntryPart { NetWorthPartId = _foreignPart, Value = 7 }]
                });
        });
    }

    private Task<NetWorthEntry> EntryAsync(Guid id)
    {
        return QueryAsync(c => c.NetWorthEntries.Include(x => x.EntryParts).SingleAsync(x => x.Id == id));
    }

    [Fact]
    public async Task Post_CreatesEntry_WithExchangeRateDate_AndSkipsZeroValues()
    {
        var response = await User.PostAsJsonAsync(Url, new
        {
            date = "2022-01-31",
            partValues = new Dictionary<string, decimal> { [_cash.ToString()] = 1234.56m, [_loan.ToString()] = 0 }
        });

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var entry = await QueryAsync(c => c.NetWorthEntries.Include(x => x.EntryParts)
            .SingleAsync(x => x.UserId == UserId && x.Date == new DateTime(2022, 1, 31)));
        entry.ExchangeRateDate.Should().Be(DatabaseFixture.RateDate);
        entry.EntryParts.Should().ContainSingle()
            .Which.Should().BeEquivalentTo(new { NetWorthPartId = _cash, Value = 1234.56m });
    }

    [Fact]
    public async Task Post_AcceptsNegativeValuesWithinRange()
    {
        await (await User.PostAsJsonAsync(Url, new
        {
            date = "2022-03-31",
            partValues = new Dictionary<string, decimal> { [_loan.ToString()] = -100_000_000 }
        })).ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await QueryAsync(c => c.NetWorthEntryParts.SingleAsync(x => x.NetWorthPartId == _loan))).Value
            .Should().Be(-100_000_000);
    }

    [Theory]
    [InlineData("not-a-date", "Date")]
    [InlineData("", "Date")]
    public async Task Post_RejectsInvalidDate(string date, string property)
    {
        var response = await User.PostAsJsonAsync(Url, new
        {
            date, partValues = new Dictionary<string, decimal> { [_cash.ToString()] = 1 }
        });

        await response.ShouldBeValidationProblemAsync(property);
    }

    [Fact]
    public async Task Post_RejectsInvalidPartValues()
    {
        await (await User.PostAsJsonAsync(Url, new { date = "2022-01-31" })).ShouldBeValidationProblemAsync("PartValues");
        await (await User.PostAsJsonAsync(Url, new
        {
            date = "2022-01-31", partValues = new Dictionary<string, decimal> { ["not-a-guid"] = 1 }
        })).ShouldBeValidationProblemAsync("PartValues[0].Key");
        await (await User.PostAsJsonAsync(Url, new
        {
            date = "2022-01-31", partValues = new Dictionary<string, decimal> { [_cash.ToString()] = 100_000_001 }
        })).ShouldBeValidationProblemAsync("PartValues[0].Value");
        await (await User.PostAsJsonAsync(Url, new
        {
            date = "2022-01-31", partValues = new Dictionary<string, decimal> { [_foreignPart.ToString()] = 1 }
        })).ShouldBeValidationProblemAsync("Parts");

        (await QueryAsync(c => c.NetWorthEntries.CountAsync(x => x.UserId == UserId))).Should().Be(1);
    }

    [Fact]
    public async Task Put_ReplacesValuesOfOwnEntry()
    {
        var response = await User.PutAsJsonAsync(Url, new
        {
            id = _entry,
            date = "2022-02-28",
            partValues = new Dictionary<string, decimal> { [_cash.ToString()] = 0, [_loan.ToString()] = -50 }
        });

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        (await EntryAsync(_entry)).EntryParts.Should().ContainSingle()
            .Which.Should().BeEquivalentTo(new { NetWorthPartId = _loan, Value = -50m });
    }

    [Fact]
    public async Task Put_ReturnsNotFound_ForForeignEntry_AndRejectsForeignParts()
    {
        (await User.PutAsJsonAsync(Url, new
        {
            id = _foreignEntry, date = "2022-02-28", partValues = new Dictionary<string, decimal> { [_cash.ToString()] = 1 }
        })).StatusCode.Should().Be(HttpStatusCode.NotFound);
        await (await User.PutAsJsonAsync(Url, new
        {
            id = _entry, date = "2022-02-28", partValues = new Dictionary<string, decimal> { [_foreignPart.ToString()] = 1 }
        })).ShouldBeValidationProblemAsync("Parts");
        await (await User.PutAsJsonAsync(Url, new
        {
            date = "2022-02-28", partValues = new Dictionary<string, decimal>()
        })).ShouldBeValidationProblemAsync("Id");

        (await EntryAsync(_entry)).EntryParts.Should().ContainSingle(x => x.NetWorthPartId == _cash && x.Value == 10);
        (await EntryAsync(_foreignEntry)).EntryParts.Should().ContainSingle(x => x.Value == 7);
    }

    [Fact]
    public async Task Delete_RemovesOwnEntryWithItsValues()
    {
        await (await User.DeleteAsync($"{Url}?id={_entry}")).ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await QueryAsync(c => c.NetWorthEntries.AnyAsync(x => x.Id == _entry))).Should().BeFalse();
        (await QueryAsync(c => c.NetWorthEntryParts.AnyAsync(x => x.NetWorthEntryId == _entry))).Should().BeFalse();
    }

    [Fact]
    public async Task Delete_ReturnsNotFound_ForForeignOrUnknownEntry()
    {
        (await User.DeleteAsync($"{Url}?id={_foreignEntry}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await User.DeleteAsync($"{Url}?id={Guid.NewGuid()}")).StatusCode.Should().Be(HttpStatusCode.NotFound);

        (await QueryAsync(c => c.NetWorthEntries.CountAsync())).Should().Be(2);
    }
}
