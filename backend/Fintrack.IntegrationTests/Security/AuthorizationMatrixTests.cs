using System;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Threading.Tasks;
using Fintrack.IntegrationTests.Infrastructure;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.ActionConstraints;
using Microsoft.AspNetCore.Mvc.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using Xunit;

namespace Fintrack.IntegrationTests.Security;

public enum Access
{
    /// <summary>Any signed-in user, including one with an unverified e-mail.</summary>
    Authenticated,

    /// <summary>Signed-in user with a verified e-mail.</summary>
    Verified,

    /// <summary>The admin, with a verified e-mail.</summary>
    Admin
}

/// <summary>Checks the access level of every API endpoint; a new endpoint fails the test until it is listed here.</summary>
public class AuthorizationMatrixTests(DatabaseFixture database) : ApiTestBase(database)
{
    private static readonly (string Method, string Route, Access Access)[] Endpoints =
    [
        ("GET", "api/networth", Access.Verified),
        ("POST", "api/networthpart", Access.Verified),
        ("PUT", "api/networthpart", Access.Verified),
        ("DELETE", "api/networthpart", Access.Verified),
        ("POST", "api/networthpart/order", Access.Verified),
        ("POST", "api/networthentry", Access.Verified),
        ("PUT", "api/networthentry", Access.Verified),
        ("DELETE", "api/networthentry", Access.Verified),
        ("POST", "api/networthgoal", Access.Verified),
        ("PUT", "api/networthgoal", Access.Verified),
        ("DELETE", "api/networthgoal", Access.Verified),
        ("GET", "api/property", Access.Verified),
        ("POST", "api/property", Access.Verified),
        ("PUT", "api/property", Access.Verified),
        ("DELETE", "api/property", Access.Verified),
        ("GET", "api/property/details", Access.Verified),
        ("POST", "api/propertytransaction", Access.Verified),
        ("PUT", "api/propertytransaction", Access.Verified),
        ("DELETE", "api/propertytransaction", Access.Verified),

        ("GET", "api/user", Access.Authenticated),
        ("DELETE", "api/user", Access.Authenticated),
        ("POST", "api/user/message", Access.Authenticated),
        ("POST", "api/user/notifications/markasread", Access.Authenticated),
        ("POST", "api/user/settings", Access.Authenticated),
        ("POST", "api/user/language", Access.Authenticated),
        ("POST", "api/user/mailverificationsent", Access.Authenticated),
        ("GET", "api/user/export", Access.Authenticated),
        ("POST", "api/user/import", Access.Authenticated),

        ("GET", "api/admin/users", Access.Admin),
        ("GET", "api/admin/logs", Access.Admin),
        ("DELETE", "api/admin/logs", Access.Admin),
        ("GET", "api/admin/rates", Access.Admin),
        ("POST", "api/admin/rates", Access.Admin),
        ("GET", "api/admin/propertycategory", Access.Admin),
        ("POST", "api/admin/propertycategory", Access.Admin),
        ("PUT", "api/admin/propertycategory", Access.Admin),
        ("GET", "api/admin/notifications", Access.Admin),
        ("POST", "api/admin/notifications", Access.Admin),
        ("PUT", "api/admin/notifications", Access.Admin),
        ("DELETE", "api/admin/notifications", Access.Admin),
        ("POST", "api/admin/notifications/duplicate", Access.Admin)
    ];

    public static TheoryData<string, string, Access> AllEndpoints()
    {
        var data = new TheoryData<string, string, Access>();
        foreach (var (method, route, access) in Endpoints) data.Add(method, route, access);
        return data;
    }

    private static HttpRequestMessage Request(string method, string route)
    {
        return new HttpRequestMessage(new HttpMethod(method), route);
    }

    [Fact]
    public void Matrix_CoversEveryRegisteredEndpoint()
    {
        var registered = Factory.Services.GetRequiredService<IActionDescriptorCollectionProvider>()
            .ActionDescriptors.Items
            .Where(x => x.AttributeRouteInfo?.Template?.StartsWith("api/") ?? false)
            .SelectMany(x => x.ActionConstraints!.OfType<HttpMethodActionConstraint>().Single().HttpMethods
                .Select(method => (method, x.AttributeRouteInfo!.Template!.ToLowerInvariant())))
            .ToList();

        registered.Should().BeEquivalentTo(Endpoints.Select(x => (x.Method, x.Route)));
    }

    [Theory]
    [MemberData(nameof(AllEndpoints))]
    public async Task AnonymousCaller_IsRejected(string method, string route, Access access)
    {
        _ = access;
        var response = await Anonymous.SendAsync(Request(method, route));

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Theory]
    [MemberData(nameof(AllEndpoints))]
    public async Task InvalidToken_IsRejected(string method, string route, Access access)
    {
        _ = access;
        var forged = ApiFactory.CreateEmulatorToken(UserId);

        var response = await Factory.CreateClientWithToken(forged).SendAsync(Request(method, route));

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Theory]
    [MemberData(nameof(AllEndpoints))]
    public async Task UnverifiedUser_CanOnlyUseProfileEndpoints(string method, string route, Access access)
    {
        var response = await UnverifiedUser.SendAsync(Request(method, route));

        if (access == Access.Authenticated)
            response.StatusCode.Should().NotBe(HttpStatusCode.Unauthorized).And.NotBe(HttpStatusCode.Forbidden);
        else
            response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Theory]
    [MemberData(nameof(AllEndpoints))]
    public async Task RegularUser_CannotUseAdminEndpoints(string method, string route, Access access)
    {
        var response = await User.SendAsync(Request(method, route));

        if (access == Access.Admin)
            response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        else
            response.StatusCode.Should().NotBe(HttpStatusCode.Unauthorized).And.NotBe(HttpStatusCode.Forbidden);
        Factory.NbpHttpClient.Verify(x => x.GetRates(It.IsAny<DateTime>(), It.IsAny<DateTime>()), Times.Never);
    }

    [Theory]
    [MemberData(nameof(AllEndpoints))]
    public async Task Admin_CanUseEveryEndpoint(string method, string route, Access access)
    {
        _ = access;
        var response = await Admin.SendAsync(Request(method, route));

        response.StatusCode.Should().NotBe(HttpStatusCode.Unauthorized).And.NotBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task VerificationRequirement_CanBeDisabled()
    {
        var factory = CreateFactory(f => f.Settings["Auth:RequireVerifiedEmail"] = "false");
        var client = factory.CreateClientFor(UserId, emailVerified: false);

        foreach (var (method, route, _) in Endpoints.Where(x => x.Access == Access.Verified))
            (await client.SendAsync(Request(method, route))).StatusCode
                .Should().NotBe(HttpStatusCode.Forbidden, "{0} {1} should be allowed", method, route);
        (await client.GetAsync("api/admin/users")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task AdminWithUnverifiedEmail_IsForbidden()
    {
        var client = Factory.CreateClientFor(AdminId, emailVerified: false);

        foreach (var (method, route, _) in Endpoints.Where(x => x.Access == Access.Admin))
            (await client.SendAsync(Request(method, route))).StatusCode
                .Should().Be(HttpStatusCode.Forbidden, "{0} {1} should be forbidden", method, route);
    }

    [Fact]
    public async Task TokenWithoutUserId_IsForbidden()
    {
        var response = await Factory.CreateClientFor("").GetAsync("api/user");

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task MalformedExpiredOrForeignTokens_AreRejected()
    {
        var tokens = new[]
        {
            "not-a-jwt",
            ApiFactory.CreateToken(UserId) + "x",
            ApiFactory.CreateToken(UserId, expires: DateTime.UtcNow.AddMinutes(-10)),
            ApiFactory.CreateToken(UserId, audience: "another-project")
        };

        foreach (var token in tokens)
            (await Factory.CreateClientWithToken(token).GetAsync("api/user")).StatusCode
                .Should().Be(HttpStatusCode.Unauthorized, "token {0} should be rejected", token);
    }
}
