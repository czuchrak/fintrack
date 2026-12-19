using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Fintrack.App.Features.Rates;
using Fintrack.App.Features.Worker;
using Fintrack.App.HttpClients;
using Fintrack.App.Models;
using Fintrack.Database.Entities;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace Fintrack.Tests.Services;

public class WorkerServicesTests : TestBase
{
    private static List<Rate> AllRates()
    {
        return
        [
            new Rate { Code = "EUR", Mid = 5.1234M },
            new Rate { Code = "USD", Mid = 5.4321M },
            new Rate { Code = "GBP", Mid = 5.2134M },
            new Rate { Code = "CHF", Mid = 5.3142M }
        ];
    }

    [Fact]
    public async Task FillRatesAsync_AddsMissingRatesFromNbpApi()
    {
        await using (var seed = CreateContext())
        {
            seed.ExchangeRates.AddRange(AllRates().Select(x => new ExchangeRate
                { Currency = x.Code, Date = DateTime.Now.AddDays(-1).Date, Rate = x.Mid }));
            await seed.SaveChangesAsync();
        }

        var nbpHttpClient = new Mock<INbpHttpClient>();
        nbpHttpClient
            .Setup(x => x.GetRates(It.IsAny<DateTime>(), It.IsAny<DateTime>()))
            .ReturnsAsync(new List<RateTable>
            {
                new() { EffectiveDate = DateTime.Now.Date, Rates = AllRates() },
                new() { EffectiveDate = DateTime.Now.AddDays(-1).Date, Rates = AllRates() }
            });

        await using var context = CreateContext();
        await new ExchangeRateService(context, nbpHttpClient.Object, NullLogger<ExchangeRateService>.Instance)
            .FillRatesAsync();

        var rates = await context.ExchangeRates.ToListAsync();
        rates.Should().HaveCount(8);
        var todayRates = rates.Where(x => x.Date == DateTime.Now.Date).ToList();
        todayRates.Should().HaveCount(4);
        todayRates.Single(x => x.Currency == "EUR").Rate.Should().Be(5.1234M);
        todayRates.Single(x => x.Currency == "USD").Rate.Should().Be(5.4321M);
        todayRates.Single(x => x.Currency == "GBP").Rate.Should().Be(5.2134M);
        todayRates.Single(x => x.Currency == "CHF").Rate.Should().Be(5.3142M);
    }

    [Fact]
    public async Task FillRatesAsync_WithFillAll_RequestsWholeHistoryInChunks()
    {
        var nbpHttpClient = new Mock<INbpHttpClient>();
        nbpHttpClient
            .Setup(x => x.GetRates(It.IsAny<DateTime>(), It.IsAny<DateTime>()))
            .ReturnsAsync(new List<RateTable>());

        await using var context = CreateContext();
        await new ExchangeRateService(context, nbpHttpClient.Object, NullLogger<ExchangeRateService>.Instance)
            .FillRatesAsync(true);

        nbpHttpClient.Verify(x => x.GetRates(new DateTime(2020, 1, 1), It.IsAny<DateTime>()), Times.Once);
        nbpHttpClient.Verify(x => x.GetRates(It.IsAny<DateTime>(), It.IsAny<DateTime>()),
            Times.AtLeast((int)((DateTime.Now - new DateTime(2020, 1, 1)).TotalDays / 90)));
    }

    [Fact]
    public async Task RemoveUnnecessaryRatesAsync_KeepsOnlyUsedRates()
    {
        await using (var seed = CreateContext())
        {
            seed.ExchangeRates.AddRange(
                new ExchangeRate { Currency = "EUR", Date = DateTime.Parse("2020-01-01"), Rate = 5.1234M },
                new ExchangeRate { Currency = "EUR", Date = DateTime.Parse("2020-01-15"), Rate = 5.1234M },
                new ExchangeRate { Currency = "EUR", Date = DateTime.Parse("2020-02-01"), Rate = 5.1234M });
            await seed.SaveChangesAsync();
        }

        await using var context = CreateContext();
        await new ExchangeRateService(context, Mock.Of<INbpHttpClient>(), NullLogger<ExchangeRateService>.Instance)
            .RemoveUnnecessaryRatesAsync();

        var rates = await context.ExchangeRates.Select(x => x.Date).ToListAsync();
        rates.Should().BeEquivalentTo([DateTime.Parse("2020-01-01"), DateTime.Parse("2020-02-01")]);
    }

    [Fact]
    public async Task FillEntryNotificationsAsync_AddsCurrentAndFutureNotifications_AndRemovesObsolete()
    {
        await using (var seed = CreateContext())
        {
            seed.Notifications.Add(new Notification
            {
                Type = WorkerService.EntryNotificationType, Message = "old", IsActive = true,
                ValidFrom = DateTime.Now.AddMonths(-3), ValidUntil = DateTime.Now.AddMonths(-2)
            });
            await seed.SaveChangesAsync();
        }

        await using var context = CreateContext();
        await new WorkerService(context, NullLogger<WorkerService>.Instance).FillEntryNotificationsAsync();

        var monthStart = new DateTime(DateTime.Now.Year, DateTime.Now.Month, 1);
        var notifications = await context.Notifications.OrderBy(x => x.ValidFrom).ToListAsync();
        notifications.Should().HaveCount(2);
        notifications[0].ValidFrom.Should().Be(monthStart);
        notifications[0].ValidUntil.Should().Be(monthStart.AddMonths(1));
        notifications[1].ValidFrom.Should().Be(monthStart.AddMonths(1));
        notifications[1].Url.Should().Be("/networth/data");
    }

    [Fact]
    public async Task KeepAppAsync_FinishesWithoutError()
    {
        await using var context = CreateContext();

        await new WorkerService(context, NullLogger<WorkerService>.Instance).KeepAppAsync();
    }
}
