using System;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Fintrack.Security;

public static class RateLimitPolicies
{
    public const string Contact = "contact";
    public const string DataTransfer = "data-transfer";
    public const string AdminHeavy = "admin-heavy";
}

public class RateLimitSettings
{
    public int GlobalPermitLimit { get; set; } = 300;
    public int GlobalWindowSeconds { get; set; } = 60;
    public int ContactPermitLimit { get; set; } = 5;
    public int ContactWindowSeconds { get; set; } = 3600;
    public int DataTransferPermitLimit { get; set; } = 10;
    public int DataTransferWindowSeconds { get; set; } = 600;
    public int AdminHeavyPermitLimit { get; set; } = 3;
    public int AdminHeavyWindowSeconds { get; set; } = 3600;
}

public static class RateLimitingExtensions
{
    public static IServiceCollection AddFintrackRateLimiting(this IServiceCollection services,
        IConfiguration configuration)
    {
        services.Configure<RateLimitSettings>(configuration.GetSection("RateLimiting"));

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
            {
                var settings = GetSettings(ctx);
                return FixedWindow(GetPartitionKey(ctx), settings.GlobalPermitLimit, settings.GlobalWindowSeconds);
            });

            options.AddPolicy(RateLimitPolicies.Contact, ctx =>
            {
                var settings = GetSettings(ctx);
                return FixedWindow(GetPartitionKey(ctx), settings.ContactPermitLimit, settings.ContactWindowSeconds);
            });

            options.AddPolicy(RateLimitPolicies.DataTransfer, ctx =>
            {
                var settings = GetSettings(ctx);
                return FixedWindow(GetPartitionKey(ctx), settings.DataTransferPermitLimit,
                    settings.DataTransferWindowSeconds);
            });

            options.AddPolicy(RateLimitPolicies.AdminHeavy, ctx =>
            {
                var settings = GetSettings(ctx);
                return FixedWindow(GetPartitionKey(ctx), settings.AdminHeavyPermitLimit,
                    settings.AdminHeavyWindowSeconds);
            });
        });

        return services;
    }

    private static RateLimitSettings GetSettings(HttpContext context)
    {
        return context.RequestServices.GetRequiredService<IOptions<RateLimitSettings>>().Value;
    }

    private static RateLimitPartition<string> FixedWindow(string key, int permitLimit, int windowSeconds)
    {
        return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = permitLimit,
            Window = TimeSpan.FromSeconds(windowSeconds),
            QueueLimit = 0
        });
    }

    private static string GetPartitionKey(HttpContext context)
    {
        var userId = context.User.GetUserId();
        return userId != null
            ? $"user:{userId}"
            : $"ip:{context.Connection.RemoteIpAddress}";
    }
}
