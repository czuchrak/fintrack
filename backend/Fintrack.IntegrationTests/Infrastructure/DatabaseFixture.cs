using System;
using System.Threading.Tasks;
using Fintrack.Database;
using Fintrack.Database.Entities;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Respawn;
using Xunit;

namespace Fintrack.IntegrationTests.Infrastructure;

/// <summary>A migrated database owned by a single test class; <see cref="ResetAsync" /> restores the seed data.</summary>
public sealed class DatabaseFixture(SqlServerFixture sqlServer) : IAsyncLifetime
{
    public const string AdminId = "admin-user";
    public const string UserId = "regular-user";
    public const string OtherUserId = "other-user";
    public static readonly DateTime RateDate = new(2022, 1, 3);

    private Respawner? _respawner;

    public string ConnectionString { get; } = sqlServer.CreateConnectionString();

    public async ValueTask InitializeAsync()
    {
        await using (var context = CreateContext())
        {
            await context.Database.MigrateAsync();
        }

        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync();
        _respawner = await Respawner.CreateAsync(connection, new RespawnerOptions
        {
            DbAdapter = DbAdapter.SqlServer,
            TablesToIgnore = ["__EFMigrationsHistory"],
            WithReseed = true
        });
    }

    public async ValueTask DisposeAsync()
    {
        await using var context = CreateContext();
        await context.Database.EnsureDeletedAsync();
    }

    public DatabaseContext CreateContext()
    {
        return new DatabaseContext(new DbContextOptionsBuilder<DatabaseContext>()
            .UseSqlServer(ConnectionString)
            .Options);
    }

    public async Task ResetAsync()
    {
        await using (var connection = new SqlConnection(ConnectionString))
        {
            await connection.OpenAsync();
            await _respawner!.ResetAsync(connection);
        }

        await using var context = CreateContext();
        context.Settings.Add(new Setting { Name = "AdminId", Value = AdminId });
        context.Currencies.AddRange(new Currency { Code = "PLN" }, new Currency { Code = "USD" },
            new Currency { Code = "EUR" });
        foreach (var id in new[] { AdminId, UserId, OtherUserId })
            context.Users.Add(new User
            {
                Id = id,
                Email = $"{id}@example.com",
                Currency = "PLN",
                CreationDate = DateTime.Now,
                LastActivity = DateTime.Now,
                NewMonthEmailEnabled = true,
                NewsEmailEnabled = true
            });
        context.ExchangeRates.AddRange(
            new ExchangeRate { Currency = "USD", Date = RateDate, Rate = 4 },
            new ExchangeRate { Currency = "EUR", Date = RateDate, Rate = 4.5m });
        await context.SaveChangesAsync();
    }
}
