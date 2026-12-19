using Fintrack.Database;
using Microsoft.EntityFrameworkCore;

namespace Fintrack.App.Common;

public static class DatabaseContextExtensions
{
    private const string AdminIdSetting = "AdminId";

    public static async Task<bool> IsAdminAsync(this DatabaseContext context, string userId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) return false;

        var adminId = await context.Settings
            .Where(x => x.Name == AdminIdSetting)
            .Select(x => x.Value)
            .SingleOrDefaultAsync(cancellationToken);

        return !string.IsNullOrEmpty(adminId) && adminId == userId;
    }

    public static async Task EnsureAdminAsync(this DatabaseContext context, string userId,
        CancellationToken cancellationToken = default)
    {
        if (!await context.IsAdminAsync(userId, cancellationToken))
            throw new UnauthorizedAccessException("Unauthorized");
    }

    public static async Task<DateTime> GetExchangeRateDateAsync(this DatabaseContext context, DateTime date,
        CancellationToken cancellationToken = default)
    {
        var lastDate = GetLastRateDate(date);
        return await context.ExchangeRates
            .Where(x => x.Date <= lastDate)
            .Select(x => x.Date)
            .OrderByDescending(x => x)
            .FirstAsync(cancellationToken);
    }

    public static DateTime GetLastRateDate(DateTime date)
    {
        var now = DateTime.Now;
        return date.Month == now.Month && date.Year == now.Year ? now : date;
    }
}
