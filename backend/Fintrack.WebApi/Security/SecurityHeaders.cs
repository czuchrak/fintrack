using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

namespace Fintrack.Security;

public class SecurityHeadersSettings
{
    public const string DefaultContentSecurityPolicy =
        "default-src 'self'; " +
        "script-src 'self' https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com; " +
        "connect-src 'self' https://*.googleapis.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://www.google.com/recaptcha/; " +
        "frame-src 'self' https://*.firebaseapp.com https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/; " +
        "img-src 'self' data: blob: https:; " +
        "style-src 'self' 'unsafe-inline'; " +
        "font-src 'self' data:; " +
        "object-src 'none'; " +
        "base-uri 'self'; " +
        "form-action 'self'; " +
        "frame-ancestors 'none'; " +
        "upgrade-insecure-requests";

    public string ContentSecurityPolicy { get; set; } = DefaultContentSecurityPolicy;
}

public static class SecurityHeadersExtensions
{
    public static IServiceCollection AddSecurityHeaders(this IServiceCollection services,
        IConfiguration configuration)
    {
        services.Configure<SecurityHeadersSettings>(configuration.GetSection("SecurityHeaders"));
        return services;
    }

    public static IApplicationBuilder UseSecurityHeaders(this IApplicationBuilder app)
    {
        var settings = app.ApplicationServices.GetRequiredService<IOptions<SecurityHeadersSettings>>().Value;
        var isDevelopment = app.ApplicationServices.GetRequiredService<IWebHostEnvironment>().IsDevelopment();

        return app.Use(async (context, next) =>
        {
            context.Response.OnStarting(() =>
            {
                var headers = context.Response.Headers;
                headers.XContentTypeOptions = "nosniff";
                headers.XFrameOptions = "DENY";
                headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
                headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()";
                headers["Cross-Origin-Opener-Policy"] = "same-origin-allow-popups";

                // The Vite dev server injects inline scripts and uses websockets, so CSP is enforced outside Development only.
                if (!isDevelopment && !string.IsNullOrWhiteSpace(settings.ContentSecurityPolicy))
                    headers.ContentSecurityPolicy = settings.ContentSecurityPolicy;

                return System.Threading.Tasks.Task.CompletedTask;
            });

            await next();
        });
    }
}
