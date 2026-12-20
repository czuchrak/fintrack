using System;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.Profile.Models;
using Fintrack.IntegrationTests.Infrastructure;
using Fintrack.Security;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace Fintrack.IntegrationTests.Security;

public class SecurityTests(DatabaseFixture database) : ApiTestBase(database)
{
    private ApiFactory CreateE2EFactory(bool acceptEmulatorTokens = true)
    {
        return CreateFactory(f =>
        {
            f.Environment = "E2E";
            f.UseRealJwtConfiguration = true;
            f.Settings["Auth:AcceptEmulatorTokens"] = acceptEmulatorTokens.ToString();
            f.Settings["E2E:AdminId"] = AdminId;
        });
    }

    [Fact]
    public async Task HealthCheck_IsAvailableAnonymously()
    {
        var response = await Anonymous.GetAsync("health");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        (await response.Content.ReadAsStringAsync()).Should().Be("Healthy");
    }

    [Fact]
    public async Task Responses_IncludeSecurityHeaders()
    {
        var response = await User.GetAsync("api/networth");

        response.Headers.GetValues("X-Content-Type-Options").Should().Equal("nosniff");
        response.Headers.GetValues("X-Frame-Options").Should().Equal("DENY");
        response.Headers.GetValues("Referrer-Policy").Should().Equal("strict-origin-when-cross-origin");
        response.Headers.GetValues("Content-Security-Policy").Single().Should()
            .Contain("frame-ancestors 'none'").And.Contain("object-src 'none'");
    }

    [Fact]
    public async Task ValidationErrors_AreReturnedAsProblemDetails()
    {
        var response = await User.PostAsJsonAsync("api/networthpart", new { name = "Cash", type = "other", currency = "PLN" });

        var problem = await response.ShouldBeValidationProblemAsync("Type");
        problem.GetProperty("status").GetInt32().Should().Be(400);
        problem.GetProperty("title").GetString().Should().Be("Validation failed");
    }

    [Fact]
    public async Task NotFound_IsReturnedAsProblemDetails()
    {
        var response = await User.DeleteAsync($"api/networthentry?id={Guid.NewGuid()}");

        await response.ShouldHaveStatusAsync(HttpStatusCode.NotFound);
        response.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("detail").GetString()
            .Should().Be("Net worth entry not found.");
    }

    [Fact]
    public async Task AppCheck_RequiresValidToken_WhenEnabled()
    {
        var factory = CreateFactory(f =>
        {
            f.Settings["AppCheck:Enabled"] = "true";
            f.Settings["AppCheck:ProjectNumber"] = "123";
        });
        factory.AppCheckValidator
            .Setup(x => x.ValidateAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((string token, CancellationToken _) => token == "valid-token");
        var client = factory.CreateClientFor(UserId);

        (await client.GetAsync("api/networth")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var request = new HttpRequestMessage(HttpMethod.Get, "api/networth");
        request.Headers.Add(AppCheckMiddleware.HeaderName, "invalid");
        (await client.SendAsync(request)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        request = new HttpRequestMessage(HttpMethod.Get, "api/networth");
        request.Headers.Add(AppCheckMiddleware.HeaderName, "valid-token");
        (await client.SendAsync(request)).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task E2EEnvironment_AcceptsEmulatorTokens()
    {
        var factory = CreateE2EFactory();

        var verified = factory.CreateClientWithToken(ApiFactory.CreateEmulatorToken(UserId));
        (await verified.GetAsync("api/networth")).StatusCode.Should().Be(HttpStatusCode.OK);
        (await GetAsync<UserModel>(factory.CreateClientWithToken(ApiFactory.CreateEmulatorToken(AdminId)), "api/user"))
            .IsAdmin.Should().BeTrue();
        (await factory.CreateClientWithToken(ApiFactory.CreateEmulatorToken(UserId, emailVerified: false))
            .GetAsync("api/networth")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await factory.CreateAnonymousClient().GetAsync("api/networth")).StatusCode
            .Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task E2EEnvironment_StillValidatesIssuerAudienceAndLifetime()
    {
        var factory = CreateE2EFactory();
        var wrongAudience = ApiFactory.CreateToken(UserId, audience: "another-project");
        var expired = ApiFactory.CreateToken(UserId, expires: DateTime.UtcNow.AddMinutes(-10));

        foreach (var token in new[] { wrongAudience, expired })
            (await factory.CreateClientWithToken(token).GetAsync("api/networth")).StatusCode
                .Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task E2EEnvironment_SeedsReferenceData()
    {
        var factory = CreateE2EFactory();

        (await factory.CreateClientWithToken(ApiFactory.CreateEmulatorToken(UserId)).GetAsync("api/networth"))
            .StatusCode.Should().Be(HttpStatusCode.OK);

        (await QueryAsync(c => c.PropertyCategories.CountAsync())).Should().BeGreaterThan(0);
        (await QueryAsync(c => c.ExchangeRates.CountAsync())).Should().BeGreaterThan(0);
    }

    [Fact]
    public async Task EmulatorTokens_AreRejected_WhenNotEnabled()
    {
        var factory = CreateE2EFactory(acceptEmulatorTokens: false);

        (await factory.CreateClientWithToken(ApiFactory.CreateEmulatorToken(UserId)).GetAsync("api/networth"))
            .StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Theory]
    [InlineData("Production")]
    [InlineData("Development")]
    [InlineData("Test")]
    public void EmulatorTokens_CannotBeEnabledOutsideE2E(string environment)
    {
        var factory = CreateFactory(f =>
        {
            f.Environment = environment;
            f.Settings["Auth:AcceptEmulatorTokens"] = "true";
        });

        var start = () => factory.Server;

        start.Should().Throw<InvalidOperationException>().WithMessage("*AcceptEmulatorTokens*E2E*");
    }
}
