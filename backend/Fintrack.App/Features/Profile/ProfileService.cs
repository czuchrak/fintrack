using Fintrack.App.Common;
using Fintrack.App.Features.Profile.Models;
using Fintrack.App.Features.Property.Models;
using Fintrack.App.Features.Worker;
using Fintrack.App.Mails;
using Fintrack.App.Models;
using Fintrack.Database;
using Fintrack.Database.Entities;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Fintrack.App.Features.Profile;

public interface IProfileService
{
    Task<UserModel> GetOrCreateUserAsync(string userId, string email, CancellationToken cancellationToken = default);
    Task DeleteUserAsync(string userId, CancellationToken cancellationToken = default);
    Task SendMessageAsync(string userId, string email, MessageModel model,
        CancellationToken cancellationToken = default);
    Task MarkNotificationAsReadAsync(string userId, Guid notificationId,
        CancellationToken cancellationToken = default);
    Task SetSettingAsync(string userId, string name, bool value, CancellationToken cancellationToken = default);
    Task SetLanguageAsync(string userId, string language, CancellationToken cancellationToken = default);
    Task SetMailVerificationSentAsync(string userId, CancellationToken cancellationToken = default);
}

public class ProfileService(
    DatabaseContext context,
    IMailSender mailSender,
    ILogger<ProfileService> logger) : IProfileService
{
    private static readonly MessageModelValidator MessageValidator = new();

    public async Task<UserModel> GetOrCreateUserAsync(string userId, string email,
        CancellationToken cancellationToken = default)
    {
        var user = await GetOrCreateUser(userId, email, cancellationToken);

        return new UserModel
        {
            IsAdmin = await context.IsAdminAsync(userId, cancellationToken),
            Currencies = await context.Currencies.Select(x => x.Code).ToListAsync(cancellationToken),
            Notifications = await GetNotifications(userId, cancellationToken),
            Properties = user.Properties
                .Select(x => new PropertyModel
                {
                    Id = x.Id,
                    Name = x.Name,
                    IsActive = x.IsActive
                })
                .OrderBy(x => x.Name)
                .ToList(),
            MailVerificationSent = user.VerificationMailSent?.AddMinutes(5) > DateTime.Now,
            Currency = user.Currency,
            Language = user.Language,
            UserSettings = new UserSettingsModel
            {
                NewMonthEmailEnabled = user.NewMonthEmailEnabled,
                NewsEmailEnabled = user.NewsEmailEnabled
            }
        };
    }

    public async Task DeleteUserAsync(string userId, CancellationToken cancellationToken = default)
    {
        context.RemoveRange(context.Users.Where(x => x.Id == userId));
        context.RemoveRange(context.NetWorthParts.Where(x => x.UserId == userId));
        context.RemoveRange(context.Properties.Where(x => x.UserId == userId));

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task SendMessageAsync(string userId, string email, MessageModel model,
        CancellationToken cancellationToken = default)
    {
        if (model == null)
            throw new ValidationException([new ValidationFailure("Model", "Message is required.")]);

        await MessageValidator.ValidateAndThrowAsync(model, cancellationToken);

        await mailSender.SendUserMessage(new MessageModel
        {
            Email = email,
            Topic = model.Topic,
            Message = model.Message
        }, cancellationToken);

        logger.LogInformation("User {UserId} has sent contact e-mail", userId?[..Math.Min(10, userId.Length)]);
    }

    public async Task MarkNotificationAsReadAsync(string userId, Guid notificationId,
        CancellationToken cancellationToken = default)
    {
        if (await context.UserNotifications.AnyAsync(x =>
                x.NotificationId == notificationId && x.UserId == userId, cancellationToken))
            return;

        if (!await context.Notifications.AnyAsync(x => x.Id == notificationId, cancellationToken))
            throw new NotFoundException("Notification not found.");

        context.UserNotifications.Add(new UserNotification
        {
            NotificationId = notificationId,
            UserId = userId
        });

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task SetSettingAsync(string userId, string name, bool value,
        CancellationToken cancellationToken = default)
    {
        var user = await GetUser(userId, cancellationToken);

        switch (name)
        {
            case nameof(user.NewMonthEmailEnabled):
                user.NewMonthEmailEnabled = value;
                break;
            case nameof(user.NewsEmailEnabled):
                user.NewsEmailEnabled = value;
                break;
            default:
                throw new ValidationException([new ValidationFailure(nameof(name), "Unknown setting.")]);
        }

        await context.SaveChangesAsync(cancellationToken);
    }

    public static readonly string[] Languages = ["pl", "en"];

    public async Task SetLanguageAsync(string userId, string language,
        CancellationToken cancellationToken = default)
    {
        if (language == null || !Languages.Contains(language))
            throw new ValidationException([
                new ValidationFailure(nameof(language), $"Language must be one of: {string.Join(", ", Languages)}.")
            ]);

        var user = await GetUser(userId, cancellationToken);
        user.Language = language;

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task SetMailVerificationSentAsync(string userId, CancellationToken cancellationToken = default)
    {
        var user = await GetUser(userId, cancellationToken);
        user.VerificationMailSent = DateTime.Now;

        await context.SaveChangesAsync(cancellationToken);
    }

    private async Task<User> GetUser(string userId, CancellationToken cancellationToken)
    {
        return await context.Users.SingleOrDefaultAsync(x => x.Id == userId, cancellationToken)
               ?? throw new NotFoundException("User not found.");
    }

    private async Task<User> GetOrCreateUser(string userId, string email, CancellationToken cancellationToken)
    {
        var user = await context.Users
            .Include(x => x.Properties)
            .SingleOrDefaultAsync(x => x.Id == userId, cancellationToken);

        if (user == null)
        {
            await AddNewUser(userId, email, cancellationToken);
            return await context.Users
                .Include(x => x.Properties)
                .SingleAsync(x => x.Id == userId, cancellationToken);
        }

        user.LastActivity = DateTime.Now;
        await context.SaveChangesAsync(cancellationToken);

        return user;
    }

    private async Task AddNewUser(string userId, string email, CancellationToken cancellationToken)
    {
        try
        {
            context.Users.Add(new User
            {
                Id = userId,
                Email = email,
                LastActivity = DateTime.Now,
                CreationDate = DateTime.Now,
                NewMonthEmailEnabled = true,
                NewsEmailEnabled = true,
                Currency = "PLN",
                Language = User.DefaultLanguage
            });

            await context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex)
        {
            // The user may have been created by a concurrent request.
            logger.LogWarning(ex, "Could not create user {UserId}", userId[..Math.Min(10, userId.Length)]);
            context.ChangeTracker.Clear();
        }
    }

    private async Task<IEnumerable<UserNotificationModel>> GetNotifications(string userId,
        CancellationToken cancellationToken)
    {
        var readNotifications = await context.UserNotifications
            .Where(x => x.UserId == userId)
            .Select(x => x.NotificationId)
            .ToListAsync(cancellationToken);

        var notifications = await context.Notifications
            .Where(x => x.ValidFrom < DateTime.Now &&
                        x.ValidUntil > DateTime.Now &&
                        x.IsActive)
            .ToListAsync(cancellationToken);

        if (notifications.Any(x => x.Type == WorkerService.EntryNotificationType))
        {
            var now = DateTime.Now;
            var hasEntries = await context.NetWorthEntries
                .AnyAsync(x => x.UserId == userId && x.Date.Month == now.Month && x.Date.Year == now.Year,
                    cancellationToken);

            if (hasEntries) notifications.RemoveAll(x => x.Type == WorkerService.EntryNotificationType);
        }

        return notifications
            .Select(x => new UserNotificationModel
            {
                Id = x.Id,
                Type = x.Type,
                Message = x.Message,
                Url = x.Url,
                IsRead = readNotifications.Contains(x.Id),
                Date = x.ValidFrom
            })
            .OrderByDescending(x => x.Date)
            .ToList();
    }
}
