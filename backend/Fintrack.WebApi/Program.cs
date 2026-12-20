using System.Security.Authentication;
using Fintrack.App;
using Fintrack.App.HttpClients;
using Fintrack.App.Mails;
using Fintrack.Database;
using Fintrack.Extensions;
using Fintrack.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.SpaServices;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

builder.WebHost.ConfigureKestrel(kestrelOptions =>
{
    kestrelOptions.ConfigureHttpsDefaults(httpsOptions =>
    {
        httpsOptions.SslProtocols = SslProtocols.Tls12 | SslProtocols.Tls13;
    });
});

builder.Services.AddSerilog((_, logger) =>
    logger.AddEnvironmentConfiguration(builder.Environment.EnvironmentName, builder.Configuration));

builder.Services.AddDbContext<DatabaseContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("Database")));

builder.Services.AddControllers();
builder.Services.AddHealthChecks();
builder.Services.AddHttpClient<INbpHttpClient, NbpHttpClient>();
builder.Services.AddSpaStaticFiles(configuration => { configuration.RootPath = "ClientApp"; });
builder.Services.AddSwaggerGen(config => config.CustomSchemaIds(x => x.FullName));

builder.Services.AddAppServices();
builder.Services.Configure<MailSettings>(builder.Configuration.GetSection("MailSettings"));

builder.Services.AddFintrackAuthentication(builder.Configuration, builder.Environment);
builder.Services.AddFintrackRateLimiting(builder.Configuration);
builder.Services.AddSecurityHeaders(builder.Configuration);
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddQuartzJobs(builder.Configuration);
if (builder.Environment.IsE2E()) builder.Services.AddE2EServices();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    await scope.ServiceProvider.GetRequiredService<DatabaseContext>().Database.MigrateAsync();
}

if (app.Environment.IsE2E())
{
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<DatabaseContext>()
        .CreateE2EDatabase(builder.Configuration["E2E:AdminId"]);
}

if (app.Environment.IsDevelopment())
{
    using (var scope = app.Services.CreateScope())
    {
        await scope.ServiceProvider.GetRequiredService<DatabaseContext>().CreateDevelopmentDatabase();
    }

    app.UseSwagger();
    app.UseSwaggerUI(c => { c.SwaggerEndpoint("/swagger/v1/swagger.json", "Fintrack API V1"); });
}
else
{
    app.UseHsts();
}

app.UseExceptionHandler();
app.UseSecurityHeaders();
app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseSpaStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        ctx.Context.Response.Headers.CacheControl = "max-age=3000, must-revalidate";
    }
});

app.UseRouting();

app.UseAppCheck();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

// Endpoints must run before the terminal UseSpa middleware, so they cannot use top-level route registration.
#pragma warning disable ASP0014
app.UseEndpoints(endpoints =>
{
    endpoints.MapControllers();
    endpoints.MapHealthChecks("/health");
});
#pragma warning restore ASP0014

app.UseSpa(spa =>
{
    spa.Options.SourcePath = "../../frontend";

    if (app.Environment.IsDevelopment())
        spa.UseProxyToSpaDevelopmentServer(builder.Configuration["SpaDevServerUrl"] ?? "http://localhost:3000");
});

try
{
    await app.RunAsync();
}
finally
{
    await Log.CloseAndFlushAsync();
}

public partial class Program;
