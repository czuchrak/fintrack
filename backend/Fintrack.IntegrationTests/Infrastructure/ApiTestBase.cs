using System;
using System.Collections.Generic;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using Fintrack.Database;
using FluentAssertions;
using Xunit;

namespace Fintrack.IntegrationTests.Infrastructure;

/// <summary>
/// Base class for API tests: the class database is reset to the seed data before every test and
/// ready-made clients exist for an admin, two regular users, an unverified user and an anonymous caller.
/// </summary>
public abstract class ApiTestBase(DatabaseFixture database) : IClassFixture<DatabaseFixture>, IAsyncLifetime
{
    protected const string AdminId = DatabaseFixture.AdminId;
    protected const string UserId = DatabaseFixture.UserId;
    protected const string OtherUserId = DatabaseFixture.OtherUserId;

    protected static readonly JsonSerializerOptions Json = JsonSerializerOptions.Web;

    private readonly List<ApiFactory> _factories = [];
    private ApiFactory? _factory;

    protected DatabaseFixture Database => database;
    protected ApiFactory Factory => _factory ??= CreateFactory();

    protected HttpClient User => Factory.CreateClientFor(UserId);
    protected HttpClient OtherUser => Factory.CreateClientFor(OtherUserId);
    protected HttpClient Admin => Factory.CreateClientFor(AdminId);
    protected HttpClient UnverifiedUser => Factory.CreateClientFor(UserId, emailVerified: false);
    protected HttpClient Anonymous => Factory.CreateAnonymousClient();

    public virtual async ValueTask InitializeAsync()
    {
        await database.ResetAsync();
    }

    public async ValueTask DisposeAsync()
    {
        foreach (var factory in _factories) await factory.DisposeAsync();
        GC.SuppressFinalize(this);
    }

    protected ApiFactory CreateFactory(Action<ApiFactory>? configure = null)
    {
        var factory = new ApiFactory(database.ConnectionString);
        configure?.Invoke(factory);
        _factories.Add(factory);
        return factory;
    }

    protected async Task SeedAsync(Action<DatabaseContext> seed)
    {
        await using var context = database.CreateContext();
        seed(context);
        await context.SaveChangesAsync();
    }

    protected async Task<T> QueryAsync<T>(Func<DatabaseContext, Task<T>> query)
    {
        await using var context = database.CreateContext();
        return await query(context);
    }

    protected static async Task<T> ReadAsync<T>(HttpResponseMessage response)
    {
        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        return (await response.Content.ReadFromJsonAsync<T>(Json))!;
    }

    protected static async Task<T> GetAsync<T>(HttpClient client, string url)
    {
        return await ReadAsync<T>(await client.GetAsync(url));
    }
}

public static class HttpResponseMessageExtensions
{
    /// <summary>Asserts the status code and puts the response body into the failure message.</summary>
    public static async Task ShouldHaveStatusAsync(this HttpResponseMessage response, HttpStatusCode expected)
    {
        if (response.StatusCode == expected) return;

        var body = await response.Content.ReadAsStringAsync();
        response.StatusCode.Should().Be(expected, "the response body was: {0}", body);
    }

    public static async Task<JsonElement> ShouldBeValidationProblemAsync(this HttpResponseMessage response,
        string property)
    {
        await response.ShouldHaveStatusAsync(HttpStatusCode.BadRequest);
        response.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("errors").TryGetProperty(property, out _).Should()
            .BeTrue("errors should contain {0} but were {1}", property, problem.GetProperty("errors"));
        return problem;
    }
}
