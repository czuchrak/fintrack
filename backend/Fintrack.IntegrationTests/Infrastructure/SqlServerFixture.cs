using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Data.SqlClient;
using Testcontainers.MsSql;
using Xunit;

[assembly: AssemblyFixture(typeof(Fintrack.IntegrationTests.Infrastructure.SqlServerFixture))]

namespace Fintrack.IntegrationTests.Infrastructure;

/// <summary>
/// One SQL Server for the whole test run; every test class gets its own database in it.
/// A container is started with Testcontainers unless <see cref="ExternalServerVariable" /> points to an existing server.
/// </summary>
public sealed class SqlServerFixture : IAsyncLifetime
{
    public const string Image = "mcr.microsoft.com/mssql/server:2025-latest";
    public const string ExternalServerVariable = "FINTRACK_TEST_SQLSERVER";

    private static int _databaseCounter;

    private readonly string? _externalConnectionString =
        Environment.GetEnvironmentVariable(ExternalServerVariable) is { Length: > 0 } value ? value : null;

    private MsSqlContainer? _container;

    public async ValueTask InitializeAsync()
    {
        if (_externalConnectionString != null) return;

        _container = new MsSqlBuilder(Image).Build();
        await _container.StartAsync();
    }

    public async ValueTask DisposeAsync()
    {
        if (_container != null) await _container.DisposeAsync();
    }

    public string CreateConnectionString()
    {
        var name = $"fintrack_it_{Interlocked.Increment(ref _databaseCounter)}_{Guid.NewGuid():N}"[..40];
        return new SqlConnectionStringBuilder(_externalConnectionString ?? _container!.GetConnectionString())
        {
            InitialCatalog = name,
            TrustServerCertificate = true
        }.ConnectionString;
    }
}
