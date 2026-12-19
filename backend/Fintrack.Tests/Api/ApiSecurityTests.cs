using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Models;
using Fintrack.Database.Entities;
using Fintrack.Security;
using FluentAssertions;
using Moq;
using Xunit;

namespace Fintrack.Tests.Api;

public class ApiSecurityTests
{
    private static async Task<ApiFactory> CreateFactoryAsync(Action<ApiFactory>? configure = null,
        Action<Fintrack.Database.DatabaseContext>? seed = null)
    {
        var factory = new ApiFactory();
        configure?.Invoke(factory);
        await factory.SeedAsync(seed);
        return factory;
    }

    [Fact]
    public async Task Api_RejectsAnonymousRequests()
    {
        await using var factory = await CreateFactoryAsync();

        var response = await factory.CreateAnonymousClient().GetAsync("api/networth");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task VerifiedUser_CanAccessOwnData()
    {
        await using var factory = await CreateFactoryAsync();

        var response = await factory.CreateClientFor(ApiFactory.UserId).GetAsync("api/networth");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task UnverifiedUser_CannotAccessFinancialData_ButCanUseProfileEndpoints()
    {
        await using var factory = await CreateFactoryAsync();
        var client = factory.CreateClientFor(ApiFactory.UserId, emailVerified: false);

        (await client.GetAsync("api/networth")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await client.GetAsync("api/property")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await client.GetAsync("api/user")).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.PostAsync("api/user/mailVerificationSent", null)).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task UserLanguageAndPartIcon_RoundTripThroughApi()
    {
        await using var factory = await CreateFactoryAsync();
        var client = factory.CreateClientFor(ApiFactory.UserId);

        (await client.GetFromJsonAsync<JsonElement>("api/user")).GetProperty("language").GetString().Should().Be("pl");
        (await client.PostAsync("api/user/language?value=en", null)).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.GetFromJsonAsync<JsonElement>("api/user")).GetProperty("language").GetString().Should().Be("en");
        (await client.PostAsync("api/user/language?value=de", null)).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await factory.CreateAnonymousClient().PostAsync("api/user/language?value=en", null)).StatusCode
            .Should().Be(HttpStatusCode.Unauthorized);

        var part = new { name = "MINI", type = "asset", currency = "PLN", isVisible = true, order = 1, icon = "car" };
        (await client.PostAsJsonAsync("api/networthpart", part)).StatusCode.Should().Be(HttpStatusCode.OK);
        var parts = (await client.GetFromJsonAsync<JsonElement>("api/networth")).GetProperty("parts").EnumerateArray();
        parts.Should().Contain(x => x.GetProperty("name").GetString() == "MINI" && x.GetProperty("icon").GetString() == "car");
        (await client.PostAsJsonAsync("api/networthpart", new { name = "X", type = "asset", currency = "PLN", icon = "Bad Icon" }))
            .StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task UnverifiedUser_CanAccessFinancialData_WhenVerificationIsDisabled()
    {
        await using var factory = await CreateFactoryAsync(f => f.Settings["Auth:RequireVerifiedEmail"] = "false");

        var response = await factory.CreateClientFor(ApiFactory.UserId, emailVerified: false).GetAsync("api/networth");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    public static TheoryData<string, string> AdminEndpoints => new()
    {
        { "GET", "api/admin/logs" },
        { "DELETE", "api/admin/logs" },
        { "GET", "api/admin/users" },
        { "GET", "api/admin/notifications" },
        { "GET", "api/admin/propertycategory" },
        { "GET", "api/admin/rates" },
        { "POST", "api/admin/rates" }
    };

    [Theory]
    [MemberData(nameof(AdminEndpoints))]
    public async Task AdminEndpoints_AreForbiddenForRegularUsers(string method, string url)
    {
        await using var factory = await CreateFactoryAsync();

        var response = await factory.CreateClientFor(ApiFactory.UserId)
            .SendAsync(new HttpRequestMessage(new HttpMethod(method), url));

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        factory.NbpHttpClient.Verify(x => x.GetRates(It.IsAny<DateTime>(), It.IsAny<DateTime>()), Times.Never);
    }

    [Fact]
    public async Task RatesRefill_WorksForAdmin_ButNotWhenAdminEmailIsUnverified()
    {
        await using var factory = await CreateFactoryAsync();

        (await factory.CreateClientFor(ApiFactory.AdminId, emailVerified: false).PostAsync("api/admin/rates", null))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
        factory.NbpHttpClient.Verify(x => x.GetRates(It.IsAny<DateTime>(), It.IsAny<DateTime>()), Times.Never);

        (await factory.CreateClientFor(ApiFactory.AdminId).PostAsync("api/admin/rates", null))
            .StatusCode.Should().Be(HttpStatusCode.OK);
        factory.NbpHttpClient.Verify(x => x.GetRates(new DateTime(2020, 1, 1), It.IsAny<DateTime>()), Times.Once);
    }

    [Fact]
    public async Task AdminEndpoints_WorkForAdmin()
    {
        await using var factory = await CreateFactoryAsync();
        var client = factory.CreateClientFor(ApiFactory.AdminId);

        (await client.GetAsync("api/admin/users")).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.GetAsync("api/admin/logs")).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task ValidationErrors_Return400ProblemDetails()
    {
        await using var factory = await CreateFactoryAsync();

        var response = await factory.CreateClientFor(ApiFactory.UserId)
            .PostAsJsonAsync("api/networthpart", new { name = "Cash", type = "other", currency = "PLN" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        response.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("errors").TryGetProperty("Type", out _).Should().BeTrue();
    }

    [Fact]
    public async Task MissingOrForeignResources_Return404()
    {
        var foreignEntryId = Guid.NewGuid();
        await using var factory = await CreateFactoryAsync(seed: context =>
            context.NetWorthEntries.Add(new NetWorthEntry { Id = foreignEntryId, UserId = ApiFactory.OtherUserId }));
        var client = factory.CreateClientFor(ApiFactory.UserId);

        (await client.DeleteAsync($"api/networthentry?id={Guid.NewGuid()}"))
            .StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await client.DeleteAsync($"api/networthentry?id={foreignEntryId}"))
            .StatusCode.Should().Be(HttpStatusCode.NotFound);
        factory.WithScope(c => c.NetWorthEntries.Any(x => x.Id == foreignEntryId)).Should().BeTrue();
    }

    [Fact]
    public async Task AddingEntry_WithPartOfAnotherUser_IsRejected()
    {
        var foreignPartId = Guid.NewGuid();
        await using var factory = await CreateFactoryAsync(seed: context =>
            context.NetWorthParts.Add(new NetWorthPart
            {
                Id = foreignPartId, Name = "Foreign", Type = "asset", Currency = "PLN",
                UserId = ApiFactory.OtherUserId
            }));

        var response = await factory.CreateClientFor(ApiFactory.UserId).PostAsJsonAsync("api/networthentry", new
        {
            date = "2022-01-01",
            partValues = new Dictionary<string, decimal> { [foreignPartId.ToString()] = 100 }
        });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        factory.WithScope(c => c.NetWorthEntries.Count()).Should().Be(0);
    }

    [Fact]
    public async Task ContactMessage_UsesTokenEmail_AndIsRateLimited()
    {
        await using var factory = await CreateFactoryAsync(f => f.Settings["RateLimiting:ContactPermitLimit"] = "2");
        var client = factory.CreateClientFor(ApiFactory.UserId);
        var message = new { email = "spoofed@example.com", topic = "Hi", message = "Hello" };

        (await client.PostAsJsonAsync("api/user/message", message)).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.PostAsJsonAsync("api/user/message", message)).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.PostAsJsonAsync("api/user/message", message)).StatusCode
            .Should().Be(HttpStatusCode.TooManyRequests);

        factory.MailSender.Verify(x => x.SendUserMessage(
            It.Is<MessageModel>(m => m.Email == $"{ApiFactory.UserId}@example.com"),
            It.IsAny<CancellationToken>()), Times.Exactly(2));
    }

    [Fact]
    public async Task Import_RejectsOversizedFile()
    {
        await using var factory = await CreateFactoryAsync();
        using var content = new MultipartFormDataContent();
        content.Add(new ByteArrayContent(new byte[Fintrack.App.Features.Profile.UserDataService.MaxFileSize + 10]),
            "file", "data.csv");

        var response = await factory.CreateClientFor(ApiFactory.UserId).PostAsync("api/user/import", content);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ImportAndExport_WorkThroughApi()
    {
        await using var factory = await CreateFactoryAsync();
        var client = factory.CreateClientFor(ApiFactory.UserId);
        using var content = new MultipartFormDataContent();
        content.Add(new StringContent("## Net Worth\nDate,Cash (USD|asset)\n2022-01-31,100\n"), "file", "data.csv");

        var import = await client.PostAsync("api/user/import", content);
        import.StatusCode.Should().Be(HttpStatusCode.OK);
        (await import.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("entriesAdded").GetInt32().Should().Be(1);

        var export = await client.GetAsync("api/user/export");
        export.StatusCode.Should().Be(HttpStatusCode.OK);
        export.Content.Headers.ContentType!.MediaType.Should().Be("text/csv");
        (await export.Content.ReadAsStringAsync()).Should().Contain("2022-01-31,100");
    }

    [Fact]
    public async Task Responses_IncludeSecurityHeaders()
    {
        await using var factory = await CreateFactoryAsync();

        var response = await factory.CreateClientFor(ApiFactory.UserId).GetAsync("api/networth");

        response.Headers.GetValues("X-Content-Type-Options").Should().Equal("nosniff");
        response.Headers.GetValues("X-Frame-Options").Should().Equal("DENY");
        response.Headers.GetValues("Referrer-Policy").Should().Equal("strict-origin-when-cross-origin");
        response.Headers.GetValues("Content-Security-Policy").Single().Should()
            .Contain("frame-ancestors 'none'").And.Contain("object-src 'none'");
    }

    [Fact]
    public async Task AppCheck_RequiresValidToken_WhenEnabled()
    {
        await using var factory = await CreateFactoryAsync(f =>
        {
            f.Settings["AppCheck:Enabled"] = "true";
            f.Settings["AppCheck:ProjectNumber"] = "123";
        });
        factory.AppCheckValidator
            .Setup(x => x.ValidateAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((string token, CancellationToken _) => token == "valid-token");
        var client = factory.CreateClientFor(ApiFactory.UserId);

        (await client.GetAsync("api/networth")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var request = new HttpRequestMessage(HttpMethod.Get, "api/networth");
        request.Headers.Add(AppCheckMiddleware.HeaderName, "invalid");
        (await client.SendAsync(request)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        request = new HttpRequestMessage(HttpMethod.Get, "api/networth");
        request.Headers.Add(AppCheckMiddleware.HeaderName, "valid-token");
        (await client.SendAsync(request)).StatusCode.Should().Be(HttpStatusCode.OK);
    }
}
