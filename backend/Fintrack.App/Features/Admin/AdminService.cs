using Fintrack.App.Common;
using Fintrack.App.Features.Admin.Models;
using Fintrack.App.Features.Rates;
using Fintrack.App.Models;
using Fintrack.Database;
using Fintrack.Database.Entities;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Fintrack.App.Features.Admin;

public interface IAdminService
{
    Task<bool> IsAdminAsync(string userId, CancellationToken cancellationToken = default);

    Task<IEnumerable<LogModel>> GetLogsAsync(string userId, int limit = AdminService.DefaultLogsLimit,
        CancellationToken cancellationToken = default);
    Task DeleteLogsAsync(string userId, CancellationToken cancellationToken = default);

    Task<IEnumerable<UserModel>> GetUsersAsync(string userId, CancellationToken cancellationToken = default);

    Task<IEnumerable<NotificationModel>> GetNotificationsAsync(string userId,
        CancellationToken cancellationToken = default);
    Task AddNotificationAsync(string userId, NotificationModel model, CancellationToken cancellationToken = default);
    Task UpdateNotificationAsync(string userId, NotificationModel model,
        CancellationToken cancellationToken = default);
    Task DuplicateNotificationAsync(string userId, Guid notificationId,
        CancellationToken cancellationToken = default);
    Task DeleteNotificationAsync(string userId, Guid notificationId, CancellationToken cancellationToken = default);

    Task<IEnumerable<PropertyCategoryModel>> GetPropertyCategoriesAsync(string userId,
        CancellationToken cancellationToken = default);
    Task AddPropertyCategoryAsync(string userId, PropertyCategoryModel model,
        CancellationToken cancellationToken = default);
    Task UpdatePropertyCategoryAsync(string userId, PropertyCategoryModel model,
        CancellationToken cancellationToken = default);

    Task<IEnumerable<ExchangeRateModel>> GetExchangeRatesAsync(string userId,
        CancellationToken cancellationToken = default);
    Task RefillExchangeRatesAsync(string userId, CancellationToken cancellationToken = default);
}

public class AdminService(DatabaseContext context, IExchangeRateService exchangeRateService) : IAdminService
{
    public const int DefaultLogsLimit = 1000;
    public const int MaxLogsLimit = 5000;

    private static readonly NotificationModelValidator AddNotificationValidator = new(false);
    private static readonly NotificationModelValidator UpdateNotificationValidator = new(true);
    private static readonly PropertyCategoryModelValidator AddCategoryValidator = new(false);
    private static readonly PropertyCategoryModelValidator UpdateCategoryValidator = new(true);

    public Task<bool> IsAdminAsync(string userId, CancellationToken cancellationToken = default)
    {
        return context.IsAdminAsync(userId, cancellationToken);
    }

    public async Task<IEnumerable<LogModel>> GetLogsAsync(string userId, int limit = DefaultLogsLimit,
        CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);

        return await context.Logs
            .OrderByDescending(x => x.Id)
            .Take(Math.Clamp(limit, 1, MaxLogsLimit))
            .Select(x => new LogModel
            {
                Id = x.Id,
                Level = x.Level,
                Message = x.Message,
                Timestamp = x.TimeStamp,
                Exception = x.Exception
            })
            .ToListAsync(cancellationToken);
    }

    public async Task DeleteLogsAsync(string userId, CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);

        context.Logs.RemoveRange(context.Logs);
        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task<IEnumerable<UserModel>> GetUsersAsync(string userId,
        CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);

        var users = await context.Users.ToListAsync(cancellationToken);
        var parts = await CountByUser(context.NetWorthParts.Select(x => x.UserId), cancellationToken);
        var entries = await CountByUser(context.NetWorthEntries.Select(x => x.UserId), cancellationToken);
        var properties = await CountByUser(context.Properties.Select(x => x.UserId), cancellationToken);
        var goals = await CountByUser(context.NetWorthGoals.Select(x => x.UserId), cancellationToken);

        return users.Select(x => new UserModel
        {
            Id = x.Id,
            Name = x.Email?.Split('@').First(),
            LastActivity = x.LastActivity,
            CreationDate = x.CreationDate,
            NewMonthEmailEnabled = x.NewMonthEmailEnabled,
            NewsEmailEnabled = x.NewsEmailEnabled,
            PartsCount = parts.GetValueOrDefault(x.Id),
            EntriesCount = entries.GetValueOrDefault(x.Id),
            GoalsCount = goals.GetValueOrDefault(x.Id),
            PropertiesCount = properties.GetValueOrDefault(x.Id)
        }).ToList();
    }

    public async Task<IEnumerable<NotificationModel>> GetNotificationsAsync(string userId,
        CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);

        var notifications = await context.Notifications.ToListAsync(cancellationToken);
        var readCounts = await context.UserNotifications
            .GroupBy(x => x.NotificationId)
            .Select(x => new { x.Key, Count = x.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, cancellationToken);
        var usersCount = await context.Users.CountAsync(cancellationToken);

        return notifications.Select(x => new NotificationModel
        {
            Id = x.Id,
            Type = x.Type,
            Message = x.Message,
            Url = x.Url,
            ValidFrom = x.ValidFrom,
            ValidUntil = x.ValidUntil,
            IsActive = x.IsActive,
            ReadCount = readCounts.GetValueOrDefault(x.Id),
            UsersCount = usersCount
        }).ToList();
    }

    public async Task AddNotificationAsync(string userId, NotificationModel model,
        CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);
        await AddNotificationValidator.ValidateAndThrowAsync(model, cancellationToken);

        context.Notifications.Add(new Notification
        {
            Type = model.Type,
            Message = model.Message,
            Url = model.Url,
            ValidFrom = model.ValidFrom,
            ValidUntil = model.ValidUntil,
            IsActive = model.IsActive
        });

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateNotificationAsync(string userId, NotificationModel model,
        CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);
        await UpdateNotificationValidator.ValidateAndThrowAsync(model, cancellationToken);

        var notification = await GetNotification(model.Id!.Value, cancellationToken);
        notification.Type = model.Type;
        notification.Message = model.Message;
        notification.Url = model.Url;
        notification.ValidFrom = model.ValidFrom;
        notification.ValidUntil = model.ValidUntil;
        notification.IsActive = model.IsActive;

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task DuplicateNotificationAsync(string userId, Guid notificationId,
        CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);

        var notification = await GetNotification(notificationId, cancellationToken);
        context.Notifications.Add(new Notification
        {
            Type = notification.Type,
            Message = notification.Message,
            Url = notification.Url,
            ValidFrom = notification.ValidFrom,
            ValidUntil = notification.ValidUntil,
            IsActive = false
        });

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteNotificationAsync(string userId, Guid notificationId,
        CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);

        var notification = await GetNotification(notificationId, cancellationToken);
        context.Notifications.Remove(notification);

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task<IEnumerable<PropertyCategoryModel>> GetPropertyCategoriesAsync(string userId,
        CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);

        var counts = await context.PropertyTransactions
            .GroupBy(x => x.CategoryId)
            .Select(x => new { x.Key, Count = x.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, cancellationToken);

        return (await context.PropertyCategories.ToListAsync(cancellationToken))
            .Select(x => new PropertyCategoryModel
            {
                Id = x.Id,
                Name = x.Name,
                Type = x.Type,
                IsCost = x.IsCost,
                Count = counts.GetValueOrDefault(x.Id)
            })
            .OrderBy(x => x.Name)
            .ToList();
    }

    public async Task AddPropertyCategoryAsync(string userId, PropertyCategoryModel model,
        CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);
        await AddCategoryValidator.ValidateAndThrowAsync(model, cancellationToken);

        context.PropertyCategories.Add(new PropertyCategory
        {
            Name = model.Name,
            Type = model.Type,
            IsCost = model.IsCost
        });

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdatePropertyCategoryAsync(string userId, PropertyCategoryModel model,
        CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);
        await UpdateCategoryValidator.ValidateAndThrowAsync(model, cancellationToken);

        var category = await context.PropertyCategories
                           .SingleOrDefaultAsync(x => x.Id == model.Id, cancellationToken)
                       ?? throw new NotFoundException("Property category not found.");

        category.Name = model.Name;
        category.Type = model.Type;
        category.IsCost = model.IsCost;

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task<IEnumerable<ExchangeRateModel>> GetExchangeRatesAsync(string userId,
        CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);

        return await context.ExchangeRates
            .Select(x => new ExchangeRateModel
            {
                Currency = x.Currency,
                Rate = x.Rate,
                Date = x.Date
            })
            .ToListAsync(cancellationToken);
    }

    public async Task RefillExchangeRatesAsync(string userId, CancellationToken cancellationToken = default)
    {
        await context.EnsureAdminAsync(userId, cancellationToken);
        await exchangeRateService.FillRatesAsync(true, cancellationToken);
    }

    private async Task<Notification> GetNotification(Guid notificationId, CancellationToken cancellationToken)
    {
        return await context.Notifications
                   .SingleOrDefaultAsync(x => x.Id == notificationId, cancellationToken)
               ?? throw new NotFoundException("Notification not found.");
    }

    private static async Task<Dictionary<string, int>> CountByUser(IQueryable<string> userIds,
        CancellationToken cancellationToken)
    {
        return await userIds
            .GroupBy(x => x)
            .Select(x => new { x.Key, Count = x.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, cancellationToken);
    }
}
