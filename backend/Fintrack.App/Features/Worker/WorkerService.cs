using Fintrack.Database;
using Fintrack.Database.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Fintrack.App.Features.Worker;

public interface IWorkerService
{
    Task FillEntryNotificationsAsync(CancellationToken cancellationToken = default);
    Task KeepAppAsync(CancellationToken cancellationToken = default);
}

public class WorkerService(DatabaseContext context, ILogger<WorkerService> logger) : IWorkerService
{
    public const string EntryNotificationType = "networthdata";
    private const string EntryNotificationMessage = "Dodaj aktualne wartości Twojego majątku";
    private const string EntryNotificationUrl = "/networth/data";

    public async Task FillEntryNotificationsAsync(CancellationToken cancellationToken = default)
    {
        var notifications = await context.Notifications
            .Where(x => x.Type == EntryNotificationType)
            .ToListAsync(cancellationToken);

        RemoveObsoleteNotifications(notifications);
        AddCurrentNotification(notifications);
        AddFutureNotification(notifications);

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task KeepAppAsync(CancellationToken cancellationToken = default)
    {
        await context.Logs.OrderBy(x => x.Id).FirstOrDefaultAsync(cancellationToken);
    }

    private void RemoveObsoleteNotifications(IEnumerable<Notification> notifications)
    {
        var obsoleteNotifications = notifications
            .Where(x => x.ValidUntil < DateTime.Now)
            .ToList();

        if (obsoleteNotifications.Count == 0) return;

        context.RemoveRange(obsoleteNotifications);
        logger.LogInformation("{Count} obsolete entry notifications have been removed",
            obsoleteNotifications.Count);
    }

    private void AddCurrentNotification(IEnumerable<Notification> notifications)
    {
        var currentNotification = notifications
            .SingleOrDefault(x => x.ValidFrom < DateTime.Now && x.ValidUntil > DateTime.Now);

        if (currentNotification != null) return;

        var now = GetMonthStart(DateTime.Now);
        AddNotification(now, now.AddMonths(1));
        logger.LogInformation("Current new entry notification has been added");
    }

    private void AddFutureNotification(IEnumerable<Notification> notifications)
    {
        var nextNotification = notifications.SingleOrDefault(x => x.ValidFrom > DateTime.Now);

        if (nextNotification != null) return;

        AddNotification(GetMonthStart(DateTime.Now).AddMonths(1), GetMonthStart(DateTime.Now).AddMonths(2));
        logger.LogInformation("Future new entry notification has been added");
    }

    private void AddNotification(DateTime from, DateTime until)
    {
        context.Notifications.Add(new Notification
        {
            Type = EntryNotificationType,
            Message = EntryNotificationMessage,
            Url = EntryNotificationUrl,
            ValidFrom = GetMonthStart(from),
            ValidUntil = GetMonthStart(until),
            IsActive = true
        });
    }

    private static DateTime GetMonthStart(DateTime date)
    {
        return new DateTime(date.Year, date.Month, 1);
    }
}
