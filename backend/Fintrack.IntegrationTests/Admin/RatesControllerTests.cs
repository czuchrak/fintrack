using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Threading.Tasks;
using Fintrack.App.Models;
using Fintrack.IntegrationTests.Infrastructure;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace Fintrack.IntegrationTests.Admin;

public class RatesControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/admin/rates";

    [Fact]
    public async Task Get_ReturnsStoredRates()
    {
        var result = await GetAsync<List<ExchangeRateModel>>(Admin, Url);

        result.Select(x => (x.Currency, x.Date, x.Rate)).Should().BeEquivalentTo([
            ("USD", DatabaseFixture.RateDate, 4m),
            ("EUR", DatabaseFixture.RateDate, 4.5m)
        ]);
    }

    [Fact]
    public async Task Post_RefillsRatesFromNbp_ForAllNonPlnCurrencies()
    {
        var newDate = new DateTime(2022, 1, 4);
        Factory.NbpHttpClient
            .Setup(x => x.GetRates(It.IsAny<DateTime>(), It.IsAny<DateTime>()))
            .ReturnsAsync((DateTime from, DateTime to) => from <= newDate && newDate <= to
                ? [
                    new RateTable
                    {
                        EffectiveDate = newDate,
                        Rates = [new Rate { Code = "USD", Mid = 4.0123m }, new Rate { Code = "EUR", Mid = 4.5678m }, new Rate { Code = "GBP", Mid = 5 }]
                    }
                ]
                : []);

        await (await Admin.PostAsync(Url, null)).ShouldHaveStatusAsync(HttpStatusCode.OK);

        Factory.NbpHttpClient.Verify(x => x.GetRates(new DateTime(2020, 1, 1), It.IsAny<DateTime>()), Times.Once);
        var rates = await QueryAsync(c => c.ExchangeRates.Where(x => x.Date == newDate).ToListAsync());
        rates.Select(x => (x.Currency, x.Rate)).Should().BeEquivalentTo([("USD", 4.0123m), ("EUR", 4.5678m)]);
    }

    [Fact]
    public async Task Post_IsRateLimited()
    {
        var factory = CreateFactory(f => f.Settings["RateLimiting:AdminHeavyPermitLimit"] = "1");
        var client = factory.CreateClientFor(AdminId);

        (await client.PostAsync(Url, null)).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.PostAsync(Url, null)).StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
    }

    [Fact]
    public async Task Post_IsForbiddenForRegularUser_AndUnverifiedAdmin()
    {
        (await User.PostAsync(Url, null)).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await Factory.CreateClientFor(AdminId, emailVerified: false).PostAsync(Url, null)).StatusCode
            .Should().Be(HttpStatusCode.Forbidden);

        Factory.NbpHttpClient.Verify(x => x.GetRates(It.IsAny<DateTime>(), It.IsAny<DateTime>()), Times.Never);
    }
}
