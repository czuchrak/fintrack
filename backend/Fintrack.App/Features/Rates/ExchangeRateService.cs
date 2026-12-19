using Fintrack.App.HttpClients;
using Fintrack.Database;
using Fintrack.Database.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Fintrack.App.Features.Rates;

public interface IExchangeRateService
{
    Task FillRatesAsync(bool fillAll = false, CancellationToken cancellationToken = default);
    Task RemoveUnnecessaryRatesAsync(CancellationToken cancellationToken = default);
}

public class ExchangeRateService(
    DatabaseContext context,
    INbpHttpClient nbpHttpClient,
    ILogger<ExchangeRateService> logger) : IExchangeRateService
{
    private const int FillLastDays = 3;
    private const int KeepLastDays = 5;
    private const int MaxDaysPerRequest = 90;
    private static readonly DateTime FirstDate = new(2020, 1, 1);

    public async Task FillRatesAsync(bool fillAll = false, CancellationToken cancellationToken = default)
    {
        if (fillAll) await FillRates(FirstDate, DateTime.Now, cancellationToken);

        var lastRate = await context.ExchangeRates
            .OrderByDescending(x => x.Date)
            .FirstOrDefaultAsync(cancellationToken);

        if (lastRate == null || DateTime.Now.Date != lastRate.Date)
            await FillRates(DateTime.Now.AddDays(-FillLastDays).Date, DateTime.Now, cancellationToken);
    }

    public async Task RemoveUnnecessaryRatesAsync(CancellationToken cancellationToken = default)
    {
        var rates = await context.ExchangeRates
            .Where(x => x.Date < DateTime.Now.AddDays(-KeepLastDays))
            .ToListAsync(cancellationToken);

        var usingDates = await GetUsingDates(cancellationToken);
        var ratesToRemove = rates.Where(x => !usingDates.Contains(x.Date)).ToList();

        if (ratesToRemove.Count == 0) return;

        context.ExchangeRates.RemoveRange(ratesToRemove);
        await context.SaveChangesAsync(cancellationToken);
        logger.LogInformation("{Count} unnecessary rates have been removed", ratesToRemove.Count);
    }

    private async Task FillRates(DateTime from, DateTime to, CancellationToken cancellationToken)
    {
        var currentFrom = from;
        while (currentFrom <= to)
        {
            var currentTo = currentFrom.AddDays(MaxDaysPerRequest - 1);
            if (currentTo > to) currentTo = to;

            var tables = await nbpHttpClient.GetRates(currentFrom, currentTo);

            var currencies = await context.Currencies
                .Where(x => x.Code != "PLN")
                .ToListAsync(cancellationToken);

            var dbRates = await context.ExchangeRates
                .Where(x => x.Date >= currentFrom && x.Date <= currentTo)
                .ToListAsync(cancellationToken);

            foreach (var table in tables)
            foreach (var currency in currencies
                         .Where(currency =>
                             !dbRates.Any(x =>
                                 x.Date.Date == table.EffectiveDate.Date &&
                                 x.Currency == currency.Code)))
                context.ExchangeRates.Add(new ExchangeRate
                {
                    Date = table.EffectiveDate,
                    Currency = currency.Code,
                    Rate = table.Rates.First(x => x.Code == currency.Code).Mid
                });

            if (await context.SaveChangesAsync(cancellationToken) > 0)
                logger.LogInformation("Rates from {CurrentFrom} to {CurrentTo} have been refreshed", currentFrom,
                    currentTo);

            currentFrom = currentTo.AddDays(1);
        }
    }

    private async Task<HashSet<DateTime>> GetUsingDates(CancellationToken cancellationToken)
    {
        var usingDates = (await context.NetWorthEntries
            .Select(x => x.ExchangeRateDate)
            .ToListAsync(cancellationToken)).ToHashSet();

        var rateDates = await context.ExchangeRates
            .Select(x => x.Date)
            .Distinct()
            .OrderBy(x => x)
            .ToListAsync(cancellationToken);

        var date = FirstDate;
        var endDate = DateTime.Now;
        while (date < endDate)
        {
            usingDates.Add(GetLatestDate(rateDates, date));
            date = date.AddMonths(1);
        }

        usingDates.Add(GetLatestDate(rateDates, DateTime.Now));

        return usingDates;
    }

    private static DateTime GetLatestDate(List<DateTime> sortedDates, DateTime date)
    {
        var index = sortedDates.BinarySearch(date);
        if (index >= 0) return sortedDates[index];

        index = ~index - 1;
        if (index < 0) throw new InvalidOperationException("Sequence contains no elements");

        return sortedDates[index];
    }
}
