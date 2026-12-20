using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.HttpClients;
using Fintrack.App.Mails;
using Fintrack.App.Models;
using Fintrack.Database;
using Fintrack.Database.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Fintrack.Extensions;

/// <summary>
/// Support for the "E2E" environment used by the Cypress suite: a self-seeding database and no calls to external
/// services (e-mails are logged, exchange rates are generated).
/// </summary>
public static class E2EExtensions
{
    public const string EnvironmentName = "E2E";

    /// <summary>Exchange rate date seeded for every currency, so entries from 2020 onwards always find a rate.</summary>
    public static readonly DateTime SeedRateDate = new(2020, 1, 2);

    public static bool IsE2E(this IHostEnvironment environment)
    {
        return environment.IsEnvironment(EnvironmentName);
    }

    public static IServiceCollection AddE2EServices(this IServiceCollection services)
    {
        services.Replace(ServiceDescriptor.Transient<IMailSender, E2EMailSender>());
        services.Replace(ServiceDescriptor.Transient<INbpHttpClient, E2ENbpHttpClient>());
        return services;
    }

    public static async Task CreateE2EDatabase(this DatabaseContext context, string adminId)
    {
        await context.CreateDevelopmentDatabase(adminId);

        if (await context.ExchangeRates.AnyAsync()) return;

        var currencies = await context.Currencies.Where(x => x.Code != "PLN").Select(x => x.Code).ToListAsync();
        context.ExchangeRates.AddRange(currencies.Select(code => new ExchangeRate
        {
            Currency = code,
            Date = SeedRateDate,
            Rate = E2ENbpHttpClient.RateFor(code)
        }));
        await context.SaveChangesAsync();
    }
}

/// <summary>Logs e-mails instead of sending them; the log lands in the Logs table and is visible in the admin panel.</summary>
public class E2EMailSender(ILogger<E2EMailSender> logger) : IMailSender
{
    public Task SendUserMessage(MessageModel message, CancellationToken cancellationToken)
    {
        logger.LogInformation("E2E contact message from {Email}: {Topic} - {Message}", message.Email, message.Topic,
            message.Message);
        return Task.CompletedTask;
    }

    public Task SendStatusMessage(string message, CancellationToken cancellationToken)
    {
        logger.LogInformation("E2E status message: {Message}", message);
        return Task.CompletedTask;
    }
}

/// <summary>Returns fixed NBP-like rate tables (one per requested range) without calling api.nbp.pl.</summary>
public class E2ENbpHttpClient : INbpHttpClient
{
    private static readonly string[] Currencies = ["USD", "EUR", "GBP", "CHF"];

    public static decimal RateFor(string code)
    {
        return code switch { "USD" => 4m, "EUR" => 4.5m, "GBP" => 5m, _ => 4.2m };
    }

    public Task<IEnumerable<RateTable>> GetRates(DateTime from, DateTime to)
    {
        IEnumerable<RateTable> tables =
        [
            new RateTable
            {
                EffectiveDate = to.Date,
                Rates = Currencies.Select(code => new Rate { Code = code, Mid = RateFor(code) }).ToList()
            }
        ];
        return Task.FromResult(tables);
    }
}
