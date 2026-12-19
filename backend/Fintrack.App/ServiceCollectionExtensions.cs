using Fintrack.App.Features.Admin;
using Fintrack.App.Features.NetWorth;
using Fintrack.App.Features.Profile;
using Fintrack.App.Features.Property;
using Fintrack.App.Features.Rates;
using Fintrack.App.Features.Worker;
using Fintrack.App.Mails;
using Microsoft.Extensions.DependencyInjection;

namespace Fintrack.App;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddAppServices(this IServiceCollection services)
    {
        services.AddScoped<IAdminService, AdminService>();
        services.AddScoped<INetWorthService, NetWorthService>();
        services.AddScoped<IProfileService, ProfileService>();
        services.AddScoped<IUserDataService, UserDataService>();
        services.AddScoped<IPropertyService, PropertyService>();
        services.AddScoped<IExchangeRateService, ExchangeRateService>();
        services.AddScoped<IWorkerService, WorkerService>();
        services.AddTransient<IMailSender, MailSender>();

        return services;
    }
}
