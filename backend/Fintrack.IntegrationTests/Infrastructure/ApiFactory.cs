using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using Fintrack.App.HttpClients;
using Fintrack.App.Mails;
using Fintrack.App.Models;
using Fintrack.Database;
using Fintrack.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Moq;

namespace Fintrack.IntegrationTests.Infrastructure;

/// <summary>Hosts the real API against a Testcontainers SQL Server database; external services are mocked.</summary>
public sealed class ApiFactory(string connectionString) : WebApplicationFactory<Program>
{
    public const string ProjectId = "test-project";
    public const string Issuer = "https://securetoken.google.com/" + ProjectId;

    private static readonly SymmetricSecurityKey SigningKey =
        new(Encoding.UTF8.GetBytes("integration-tests-signing-key-that-is-long-enough-for-hmac"));

    public string Environment { get; set; } = "IntegrationTest";

    /// <summary>Keeps the real JWT bearer configuration instead of trusting the test signing key.</summary>
    public bool UseRealJwtConfiguration { get; set; }

    public Mock<INbpHttpClient> NbpHttpClient { get; } = CreateNbpMock();
    public Mock<IMailSender> MailSender { get; } = new();
    public Mock<IAppCheckTokenValidator> AppCheckValidator { get; } = new();

    public Dictionary<string, string?> Settings { get; } = new()
    {
        ["FirebaseProjectId"] = ProjectId,
        ["Auth:RequireVerifiedEmail"] = "true",
        ["AppCheck:Enabled"] = "false"
    };

    private static Mock<INbpHttpClient> CreateNbpMock()
    {
        var mock = new Mock<INbpHttpClient>();
        mock.Setup(x => x.GetRates(It.IsAny<DateTime>(), It.IsAny<DateTime>()))
            .ReturnsAsync(new List<RateTable>());
        return mock;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(Environment);
        foreach (var (key, value) in Settings) builder.UseSetting(key, value);
        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(Settings));

        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<DbContextOptions<DatabaseContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<DatabaseContext>>();
            services.AddDbContext<DatabaseContext>(options => options.UseSqlServer(connectionString));

            foreach (var descriptor in services.Where(IsQuartzHostedService).ToList())
                services.Remove(descriptor);

            services.RemoveAll<INbpHttpClient>();
            services.AddSingleton(NbpHttpClient.Object);
            services.RemoveAll<IMailSender>();
            services.AddSingleton(MailSender.Object);
            services.RemoveAll<IAppCheckTokenValidator>();
            services.AddSingleton(AppCheckValidator.Object);

            if (UseRealJwtConfiguration) return;

            services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
            {
                options.Authority = null;
                options.Configuration = new OpenIdConnectConfiguration();
                options.TokenValidationParameters.IssuerSigningKey = SigningKey;
            });
        });
    }

    private static bool IsQuartzHostedService(ServiceDescriptor descriptor)
    {
        if (descriptor.ServiceType != typeof(IHostedService)) return false;

        var type = descriptor.ImplementationType ??
                   descriptor.ImplementationInstance?.GetType() ??
                   descriptor.ImplementationFactory?.Method.ReturnType;

        return (type?.FullName?.StartsWith("Quartz") ?? false) ||
               (descriptor.ImplementationFactory?.Method.DeclaringType?.FullName?.StartsWith("Quartz") ?? false);
    }

    public HttpClient CreateClientFor(string userId, bool emailVerified = true)
    {
        return CreateClientWithToken(CreateToken(userId, emailVerified));
    }

    public HttpClient CreateClientWithToken(string token)
    {
        var client = CreateAnonymousClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    public HttpClient CreateAnonymousClient()
    {
        return CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
    }

    public static string CreateToken(string userId, bool emailVerified = true, string audience = ProjectId,
        DateTime? expires = null)
    {
        var expiresAt = expires ?? DateTime.UtcNow.AddMinutes(10);
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Audience = audience,
            IssuedAt = expiresAt.AddMinutes(-20),
            NotBefore = expiresAt.AddMinutes(-20),
            Expires = expiresAt,
            Claims = Claims(userId, emailVerified),
            SigningCredentials = new SigningCredentials(SigningKey, SecurityAlgorithms.HmacSha256)
        });
    }

    /// <summary>Builds an unsigned token shaped like the ones issued by the Firebase Auth emulator.</summary>
    public static string CreateEmulatorToken(string userId, bool emailVerified = true)
    {
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Audience = ProjectId,
            Expires = DateTime.UtcNow.AddMinutes(10),
            Claims = Claims(userId, emailVerified)
        });
    }

    private static Dictionary<string, object> Claims(string userId, bool emailVerified)
    {
        return new Dictionary<string, object>
        {
            ["user_id"] = userId,
            ["email"] = $"{userId}@example.com",
            ["email_verified"] = emailVerified
        };
    }

    public T WithContext<T>(Func<DatabaseContext, T> action)
    {
        using var scope = Services.CreateScope();
        return action(scope.ServiceProvider.GetRequiredService<DatabaseContext>());
    }
}
