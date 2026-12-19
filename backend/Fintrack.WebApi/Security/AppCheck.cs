using System;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Tokens;

namespace Fintrack.Security;

public class AppCheckSettings
{
    public bool Enabled { get; set; }
    public string ProjectNumber { get; set; }
    public string JwksUrl { get; set; } = "https://firebaseappcheck.googleapis.com/v1/jwks";
}

public interface IAppCheckTokenValidator
{
    Task<bool> ValidateAsync(string token, CancellationToken cancellationToken);
}

public class AppCheckTokenValidator : IAppCheckTokenValidator
{
    private readonly ConfigurationManager<JsonWebKeySet> _keys;
    private readonly ILogger<AppCheckTokenValidator> _logger;
    private readonly AppCheckSettings _settings;
    private readonly JsonWebTokenHandler _tokenHandler = new();

    public AppCheckTokenValidator(IOptions<AppCheckSettings> settings, IHttpClientFactory httpClientFactory,
        ILogger<AppCheckTokenValidator> logger)
    {
        _settings = settings.Value;
        _logger = logger;
        _keys = new ConfigurationManager<JsonWebKeySet>(
            _settings.JwksUrl,
            new JsonWebKeySetRetriever(),
            new HttpDocumentRetriever(httpClientFactory.CreateClient(nameof(AppCheckTokenValidator))));
    }

    public async Task<bool> ValidateAsync(string token, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(token)) return false;

        var keys = await _keys.GetConfigurationAsync(cancellationToken);
        var result = await _tokenHandler.ValidateTokenAsync(token, new TokenValidationParameters
        {
            ValidIssuer = $"https://firebaseappcheck.googleapis.com/{_settings.ProjectNumber}",
            ValidAudience = $"projects/{_settings.ProjectNumber}",
            IssuerSigningKeys = keys.GetSigningKeys(),
            ValidAlgorithms = [SecurityAlgorithms.RsaSha256],
            ValidateLifetime = true
        });

        if (!result.IsValid)
            _logger.LogInformation(result.Exception, "Invalid App Check token");

        return result.IsValid;
    }

    private sealed class JsonWebKeySetRetriever : IConfigurationRetriever<JsonWebKeySet>
    {
        public async Task<JsonWebKeySet> GetConfigurationAsync(string address, IDocumentRetriever retriever,
            CancellationToken cancel)
        {
            return new JsonWebKeySet(await retriever.GetDocumentAsync(address, cancel));
        }
    }
}

public class AppCheckMiddleware(RequestDelegate next, IOptions<AppCheckSettings> settings)
{
    public const string HeaderName = "X-Firebase-AppCheck";

    public async Task InvokeAsync(HttpContext context, IAppCheckTokenValidator validator)
    {
        if (settings.Value.Enabled && context.Request.Path.StartsWithSegments("/api") &&
            !await validator.ValidateAsync(context.Request.Headers[HeaderName].ToString(), context.RequestAborted))
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return;
        }

        await next(context);
    }
}

public static class AppCheckExtensions
{
    public static IServiceCollection AddAppCheck(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<AppCheckSettings>(configuration.GetSection("AppCheck"));
        services.AddHttpClient(nameof(AppCheckTokenValidator));
        services.AddSingleton<IAppCheckTokenValidator, AppCheckTokenValidator>();

        services.AddOptions<AppCheckSettings>()
            .Validate(x => !x.Enabled || !string.IsNullOrWhiteSpace(x.ProjectNumber),
                "AppCheck:ProjectNumber is required when App Check is enabled.")
            .ValidateOnStart();

        return services;
    }

    public static IApplicationBuilder UseAppCheck(this IApplicationBuilder app)
    {
        return app.UseMiddleware<AppCheckMiddleware>();
    }
}
