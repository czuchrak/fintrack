using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading.Tasks;
using Fintrack.App.HttpClients;
using Fintrack.App.Mails;
using Fintrack.App.Models;
using Fintrack.Database;
using Fintrack.Database.Entities;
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

namespace Fintrack.Tests.Api;

public sealed class ApiFactory : WebApplicationFactory<Program>
{
    public const string AdminId = "admin-user";
    public const string UserId = "regular-user";
    public const string OtherUserId = "other-user";
    private const string ProjectId = "test-project";
    private const string Issuer = "https://securetoken.google.com/" + ProjectId;

    private static readonly SymmetricSecurityKey SigningKey =
        new(Encoding.UTF8.GetBytes("integration-tests-signing-key-that-is-long-enough-for-hmac"));

    private readonly string _databaseName = Guid.NewGuid().ToString();

    public Mock<INbpHttpClient> NbpHttpClient { get; } = new();
    public Mock<IMailSender> MailSender { get; } = new();
    public Mock<IAppCheckTokenValidator> AppCheckValidator { get; } = new();

    public Dictionary<string, string?> Settings { get; } = new()
    {
        ["FirebaseProjectId"] = ProjectId,
        ["Auth:RequireVerifiedEmail"] = "true",
        ["AppCheck:Enabled"] = "false"
    };

    public ApiFactory()
    {
        NbpHttpClient
            .Setup(x => x.GetRates(It.IsAny<DateTime>(), It.IsAny<DateTime>()))
            .ReturnsAsync(new List<RateTable>());
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("IntegrationTest");
        foreach (var (key, value) in Settings) builder.UseSetting(key, value);
        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(Settings));

        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<DbContextOptions<DatabaseContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<DatabaseContext>>();
            services.AddDbContext<DatabaseContext>(options => options.UseInMemoryDatabase(_databaseName));

            foreach (var descriptor in services.Where(IsQuartzHostedService).ToList())
                services.Remove(descriptor);

            services.RemoveAll<INbpHttpClient>();
            services.AddSingleton(NbpHttpClient.Object);
            services.RemoveAll<IMailSender>();
            services.AddSingleton(MailSender.Object);
            services.RemoveAll<IAppCheckTokenValidator>();
            services.AddSingleton(AppCheckValidator.Object);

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

    public async Task SeedAsync(Action<DatabaseContext>? seed = null)
    {
        using var scope = Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<DatabaseContext>();

        context.Settings.Add(new Setting { Name = "AdminId", Value = AdminId });
        context.Currencies.AddRange(new Currency { Code = "PLN" }, new Currency { Code = "USD" });
        foreach (var id in new[] { AdminId, UserId, OtherUserId })
            context.Users.Add(new User
            {
                Id = id, Email = $"{id}@example.com", Currency = "PLN", CreationDate = DateTime.Now,
                LastActivity = DateTime.Now
            });
        context.ExchangeRates.Add(new ExchangeRate { Currency = "USD", Date = new DateTime(2022, 1, 1), Rate = 4 });

        seed?.Invoke(context);
        await context.SaveChangesAsync();
    }

    public HttpClient CreateClientFor(string userId, bool emailVerified = true)
    {
        var client = CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateToken(userId, emailVerified));
        return client;
    }

    public HttpClient CreateAnonymousClient()
    {
        return CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
    }

    private static string CreateToken(string userId, bool emailVerified)
    {
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Audience = ProjectId,
            Expires = DateTime.UtcNow.AddMinutes(10),
            Claims = new Dictionary<string, object>
            {
                ["user_id"] = userId,
                ["email"] = $"{userId}@example.com",
                ["email_verified"] = emailVerified
            },
            SigningCredentials = new SigningCredentials(SigningKey, SecurityAlgorithms.HmacSha256)
        });
    }

    public T WithScope<T>(Func<DatabaseContext, T> action)
    {
        using var scope = Services.CreateScope();
        return action(scope.ServiceProvider.GetRequiredService<DatabaseContext>());
    }
}
