using System.Threading.Tasks;
using Fintrack.App.Features.Admin;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Fintrack.Security;

public class AuthSettings
{
    public bool RequireVerifiedEmail { get; set; } = true;
}

public static class AuthenticationExtensions
{
    public static IServiceCollection AddFintrackAuthentication(this IServiceCollection services,
        IConfiguration configuration)
    {
        services.Configure<AuthSettings>(configuration.GetSection("Auth"));

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer();

        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IConfiguration>((options, config) =>
            {
                var firebaseProjectId = config["FirebaseProjectId"];
                options.Authority = "https://securetoken.google.com/" + firebaseProjectId;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = "https://securetoken.google.com/" + firebaseProjectId,
                    ValidateAudience = true,
                    ValidAudience = firebaseProjectId,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true
                };
            });

        services.AddScoped<IAuthorizationHandler, VerifiedEmailRequirementHandler>();
        services.AddScoped<IAuthorizationHandler, AdminRequirementHandler>();

        services.AddAuthorizationBuilder()
            .AddPolicy(Policies.VerifiedEmail, policy => policy
                .RequireAuthenticatedUser()
                .AddRequirements(new VerifiedEmailRequirement()))
            .AddPolicy(Policies.Admin, policy => policy
                .RequireAuthenticatedUser()
                .AddRequirements(new VerifiedEmailRequirement(), new AdminRequirement()));

        services.AddAppCheck(configuration);

        return services;
    }
}

public class VerifiedEmailRequirement : IAuthorizationRequirement;

public class VerifiedEmailRequirementHandler(IOptions<AuthSettings> settings)
    : AuthorizationHandler<VerifiedEmailRequirement>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context,
        VerifiedEmailRequirement requirement)
    {
        if (!settings.Value.RequireVerifiedEmail || context.User.HasVerifiedEmail())
            context.Succeed(requirement);

        return Task.CompletedTask;
    }
}

public class AdminRequirement : IAuthorizationRequirement;

public class AdminRequirementHandler(IAdminService adminService) : AuthorizationHandler<AdminRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context,
        AdminRequirement requirement)
    {
        if (await adminService.IsAdminAsync(context.User.GetUserId()))
            context.Succeed(requirement);
    }
}
