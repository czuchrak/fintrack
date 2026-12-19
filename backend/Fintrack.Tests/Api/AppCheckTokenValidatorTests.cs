using System;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.Security;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using Moq;
using Xunit;

namespace Fintrack.Tests.Api;

public class AppCheckTokenValidatorTests
{
    private const string ProjectNumber = "123456";
    private static readonly RSA Rsa = RSA.Create(2048);
    private static readonly RsaSecurityKey SigningKey = new(Rsa) { KeyId = "test-key" };

    private static AppCheckTokenValidator CreateValidator()
    {
        var jwk = JsonWebKeyConverter.ConvertFromRSASecurityKey(new RsaSecurityKey(Rsa.ExportParameters(false))
        {
            KeyId = SigningKey.KeyId
        });
        var jwks = JsonSerializer.Serialize(new
        {
            keys = new[] { new { kty = jwk.Kty, kid = jwk.Kid, use = "sig", alg = "RS256", n = jwk.N, e = jwk.E } }
        });

        var httpClientFactory = new Mock<IHttpClientFactory>();
        httpClientFactory.Setup(x => x.CreateClient(It.IsAny<string>()))
            .Returns(() => new HttpClient(new StaticResponseHandler(jwks)));

        return new AppCheckTokenValidator(
            Options.Create(new AppCheckSettings { Enabled = true, ProjectNumber = ProjectNumber }),
            httpClientFactory.Object,
            NullLogger<AppCheckTokenValidator>.Instance);
    }

    private static string CreateToken(string issuer, string audience, DateTime expires, SecurityKey? key = null)
    {
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = issuer,
            Audience = audience,
            NotBefore = expires.AddHours(-2),
            IssuedAt = expires.AddHours(-2),
            Expires = expires,
            SigningCredentials = new SigningCredentials(key ?? SigningKey, SecurityAlgorithms.RsaSha256)
        });
    }

    [Fact]
    public async Task ValidateAsync_AcceptsOnlyCorrectlySignedTokensForTheProject()
    {
        var validator = CreateValidator();
        const string issuer = "https://firebaseappcheck.googleapis.com/" + ProjectNumber;
        const string audience = "projects/" + ProjectNumber;
        var expires = DateTime.UtcNow.AddHours(1);

        (await validator.ValidateAsync(CreateToken(issuer, audience, expires), CancellationToken.None))
            .Should().BeTrue();

        (await validator.ValidateAsync(CreateToken(issuer, "projects/999", expires), CancellationToken.None))
            .Should().BeFalse("audience belongs to another project");
        (await validator.ValidateAsync(CreateToken("https://evil.example/" + ProjectNumber, audience, expires),
                CancellationToken.None))
            .Should().BeFalse("issuer is not Firebase App Check");
        (await validator.ValidateAsync(CreateToken(issuer, audience, DateTime.UtcNow.AddHours(-1)),
                CancellationToken.None))
            .Should().BeFalse("token is expired");
        (await validator.ValidateAsync(
                CreateToken(issuer, audience, expires, new RsaSecurityKey(RSA.Create(2048)) { KeyId = "test-key" }),
                CancellationToken.None))
            .Should().BeFalse("token is signed with a different key");
        (await validator.ValidateAsync("not-a-token", CancellationToken.None)).Should().BeFalse();
        (await validator.ValidateAsync("", CancellationToken.None)).Should().BeFalse();
    }

    private sealed class StaticResponseHandler(string content) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(content) });
        }
    }
}
