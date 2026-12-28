using System.Globalization;
using Fintrack.App.Common;
using Fintrack.App.Features.NetWorth.Models;
using Fintrack.App.Models;
using Fintrack.Database;
using Fintrack.Database.Entities;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.EntityFrameworkCore;

namespace Fintrack.App.Features.NetWorth;

public interface INetWorthService
{
    Task<NetWorthModel> GetAsync(string userId, CancellationToken cancellationToken = default);

    Task AddEntryAsync(string userId, NetWorthEntryModel model, CancellationToken cancellationToken = default);
    Task UpdateEntryAsync(string userId, NetWorthEntryModel model, CancellationToken cancellationToken = default);
    Task RemoveEntryAsync(string userId, Guid entryId, CancellationToken cancellationToken = default);

    Task AddPartAsync(string userId, NetWorthPartModel model, CancellationToken cancellationToken = default);
    Task UpdatePartAsync(string userId, NetWorthPartModel model, CancellationToken cancellationToken = default);
    Task RemovePartAsync(string userId, Guid partId, CancellationToken cancellationToken = default);

    Task ChangePartsOrderAsync(string userId, IEnumerable<Guid> partIds,
        CancellationToken cancellationToken = default);

    Task AddGoalAsync(string userId, NetWorthGoalModel model, CancellationToken cancellationToken = default);
    Task UpdateGoalAsync(string userId, NetWorthGoalModel model, CancellationToken cancellationToken = default);
    Task RemoveGoalAsync(string userId, Guid goalId, CancellationToken cancellationToken = default);
}

public class NetWorthService(DatabaseContext context) : INetWorthService
{
    private static readonly NetWorthEntryModelValidator AddEntryValidator = new(false);
    private static readonly NetWorthEntryModelValidator UpdateEntryValidator = new(true);
    private static readonly NetWorthPartModelValidator AddPartValidator = new(false);
    private static readonly NetWorthPartModelValidator UpdatePartValidator = new(true);
    private static readonly NetWorthGoalModelValidator AddGoalValidator = new(false);
    private static readonly NetWorthGoalModelValidator UpdateGoalValidator = new(true);

    public async Task<NetWorthModel> GetAsync(string userId, CancellationToken cancellationToken = default)
    {
        var parts = await GetParts(userId, cancellationToken);
        var entries = await GetEntries(userId, cancellationToken);
        var goals = await GetGoals(userId, cancellationToken);
        var rates = await GetExchangeRates(parts, entries, cancellationToken);

        return new NetWorthModel
        {
            Entries = entries,
            Goals = goals,
            Parts = parts,
            Rates = rates
        };
    }

    public async Task AddEntryAsync(string userId, NetWorthEntryModel model,
        CancellationToken cancellationToken = default)
    {
        await AddEntryValidator.ValidateAndThrowAsync(model, cancellationToken);

        var date = DateTime.Parse(model.Date, CultureInfo.InvariantCulture).Date;
        var entryParts = await CreateEntryParts(userId, model.PartValues, cancellationToken);

        context.NetWorthEntries.Add(new NetWorthEntry
        {
            UserId = userId,
            Date = date,
            ExchangeRateDate = await context.GetExchangeRateDateAsync(date, cancellationToken),
            EntryParts = entryParts
        });

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateEntryAsync(string userId, NetWorthEntryModel model,
        CancellationToken cancellationToken = default)
    {
        await UpdateEntryValidator.ValidateAndThrowAsync(model, cancellationToken);

        var entry = await context.NetWorthEntries
                        .Include(x => x.EntryParts)
                        .SingleOrDefaultAsync(x => x.Id == model.Id && x.UserId == userId, cancellationToken)
                    ?? throw new NotFoundException("Net worth entry not found.");

        entry.EntryParts = await CreateEntryParts(userId, model.PartValues, cancellationToken);

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveEntryAsync(string userId, Guid entryId, CancellationToken cancellationToken = default)
    {
        var entry = await context.NetWorthEntries
                        .SingleOrDefaultAsync(x => x.Id == entryId && x.UserId == userId, cancellationToken)
                    ?? throw new NotFoundException("Net worth entry not found.");

        context.Remove(entry);
        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task AddPartAsync(string userId, NetWorthPartModel model,
        CancellationToken cancellationToken = default)
    {
        await AddPartValidator.ValidateAndThrowAsync(model, cancellationToken);

        if (!await context.Currencies.AnyAsync(x => x.Code == model.Currency, cancellationToken))
            throw new ValidationException([new ValidationFailure(nameof(model.Currency), "Unsupported currency.")]);

        var parts = await context.NetWorthParts
            .Where(x => x.UserId == userId)
            .ToListAsync(cancellationToken);

        var order = parts.Count != 0 ? parts.Max(x => x.Order) + 1 : 1;

        context.Add(new NetWorthPart
        {
            IsVisible = model.IsVisible,
            Name = model.Name,
            Order = order,
            Type = model.Type,
            UserId = userId,
            Currency = model.Currency,
            Icon = model.Icon
        });

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdatePartAsync(string userId, NetWorthPartModel model,
        CancellationToken cancellationToken = default)
    {
        await UpdatePartValidator.ValidateAndThrowAsync(model, cancellationToken);

        var netWorthPart = await context.NetWorthParts
                               .SingleOrDefaultAsync(x => x.Id == model.Id && x.UserId == userId, cancellationToken)
                           ?? throw new NotFoundException("Net worth part not found.");

        netWorthPart.Name = model.Name;
        netWorthPart.Type = model.Type;
        netWorthPart.IsVisible = model.IsVisible;
        netWorthPart.Icon = model.Icon;

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task RemovePartAsync(string userId, Guid partId, CancellationToken cancellationToken = default)
    {
        var parts = await context.NetWorthParts
            .Where(x => x.UserId == userId)
            .ToListAsync(cancellationToken);

        var partToRemove = parts.SingleOrDefault(x => x.Id == partId)
                           ?? throw new NotFoundException("Net worth part not found.");

        var partsToUpdate = parts.Where(x => x.Order > partToRemove.Order).ToList();
        partsToUpdate.ForEach(x => x.Order--);

        context.Remove(partToRemove);
        context.UpdateRange(partsToUpdate);

        if (parts.Count == 1)
        {
            var entriesToRemove = context.NetWorthEntries
                .Where(x => x.UserId == userId);
            context.NetWorthEntries.RemoveRange(entriesToRemove);
        }

        var goalsToRemove = await context.NetWorthGoals
            .Where(x => x.UserId == userId)
            .Include(x => x.GoalParts)
            .Where(x => x.GoalParts.Count == 1 && x.GoalParts.First().NetWorthPartId == partId)
            .ToListAsync(cancellationToken);

        if (goalsToRemove.Count != 0)
            context.NetWorthGoals.RemoveRange(goalsToRemove);

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task ChangePartsOrderAsync(string userId, IEnumerable<Guid> partIds,
        CancellationToken cancellationToken = default)
    {
        var ids = partIds?.ToList() ?? [];
        if (ids.Count == 0)
            throw new ValidationException([new ValidationFailure("PartIds", "'Part Ids' must not be empty.")]);

        var parts = await context.NetWorthParts
            .Where(x => x.UserId == userId)
            .ToListAsync(cancellationToken);

        var order = 1;
        foreach (var id in ids)
        {
            var part = parts.SingleOrDefault(x => x.Id == id)
                       ?? throw new NotFoundException("Net worth part not found.");
            part.Order = order++;
        }

        context.UpdateRange(parts);
        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task AddGoalAsync(string userId, NetWorthGoalModel model,
        CancellationToken cancellationToken = default)
    {
        await AddGoalValidator.ValidateAndThrowAsync(model, cancellationToken);
        await EnsurePartsOwned(userId, model.Parts, cancellationToken);

        context.Add(new NetWorthGoal
        {
            UserId = userId,
            Name = model.Name,
            Value = model.Fire == null ? model.Value : 0,
            ReturnRate = model.ReturnRate,
            Deadline = model.Fire == null ? model.Deadline?.Date : null,
            Fire = CreateFire(model.Fire),
            GoalParts = model.Parts
                .Distinct()
                .Select(x => new NetWorthGoalPart { NetWorthPartId = x })
                .ToList()
        });

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateGoalAsync(string userId, NetWorthGoalModel model,
        CancellationToken cancellationToken = default)
    {
        await UpdateGoalValidator.ValidateAndThrowAsync(model, cancellationToken);
        await EnsurePartsOwned(userId, model.Parts, cancellationToken);

        var goal = await context.NetWorthGoals
                       .Include(x => x.GoalParts)
                       .SingleOrDefaultAsync(x => x.Id == model.Id && x.UserId == userId, cancellationToken)
                   ?? throw new NotFoundException("Net worth goal not found.");

        goal.Name = model.Name;
        goal.Deadline = model.Fire == null ? model.Deadline?.Date : null;
        goal.Value = model.Fire == null ? model.Value : 0;
        goal.ReturnRate = model.ReturnRate;
        goal.Fire = CreateFire(model.Fire);
        goal.GoalParts = model.Parts
            .Distinct()
            .Select(x => new NetWorthGoalPart { NetWorthPartId = x })
            .ToList();

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveGoalAsync(string userId, Guid goalId, CancellationToken cancellationToken = default)
    {
        var goal = await context.NetWorthGoals
                       .SingleOrDefaultAsync(x => x.Id == goalId && x.UserId == userId, cancellationToken)
                   ?? throw new NotFoundException("Net worth goal not found.");

        context.Remove(goal);
        await context.SaveChangesAsync(cancellationToken);
    }

    private static NetWorthGoalFire CreateFire(NetWorthGoalFireModel model)
    {
        return model == null
            ? null
            : new NetWorthGoalFire
            {
                MonthlyNeed = model.MonthlyNeed,
                MonthlyDeposit = model.MonthlyDeposit,
                WithdrawalRate = model.WithdrawalRate,
                LastsUntilYear = model.LastsUntilYear,
                RetirementReturnRate = model.RetirementReturnRate,
                LeanPercent = model.LeanPercent,
                FatPercent = model.FatPercent,
                PartTimeIncome = model.PartTimeIncome,
                PartTimeUntilYear = model.PartTimeUntilYear,
                RetirementYear = model.RetirementYear,
                MainTarget = model.MainTarget
            };
    }

    private async Task<List<NetWorthEntryPart>> CreateEntryParts(string userId,
        IDictionary<string, decimal> partValues, CancellationToken cancellationToken)
    {
        var values = partValues
            .Where(x => x.Value != 0)
            .Select(x => new { PartId = Guid.Parse(x.Key), x.Value })
            .ToList();

        await EnsurePartsOwned(userId, values.Select(x => x.PartId), cancellationToken);

        return values
            .Select(x => new NetWorthEntryPart { NetWorthPartId = x.PartId, Value = x.Value })
            .ToList();
    }

    private async Task EnsurePartsOwned(string userId, IEnumerable<Guid> partIds,
        CancellationToken cancellationToken)
    {
        var ids = partIds.Distinct().ToList();
        if (ids.Count == 0) return;

        var ownedCount = await context.NetWorthParts
            .CountAsync(x => x.UserId == userId && ids.Contains(x.Id), cancellationToken);

        if (ownedCount != ids.Count)
            throw new ValidationException([new ValidationFailure("Parts", "Unknown net worth part.")]);
    }

    private async Task<IList<NetWorthPartModel>> GetParts(string userId, CancellationToken cancellationToken)
    {
        return await context.NetWorthParts
            .Where(x => x.UserId == userId)
            .Select(x => new NetWorthPartModel
            {
                Id = x.Id,
                Name = x.Name,
                IsVisible = x.IsVisible,
                Order = x.Order,
                Type = x.Type,
                Currency = x.Currency,
                Icon = x.Icon
            })
            .OrderBy(x => x.Order)
            .ToListAsync(cancellationToken);
    }

    private async Task<IList<NetWorthGoalModel>> GetGoals(string userId, CancellationToken cancellationToken)
    {
        return await context.NetWorthGoals
            .Include(x => x.GoalParts)
            .Where(x => x.UserId == userId)
            .Select(x => new NetWorthGoalModel
            {
                Id = x.Id,
                Name = x.Name,
                Deadline = x.Deadline,
                Parts = x.GoalParts.Select(y => y.NetWorthPartId),
                Value = x.Value,
                ReturnRate = x.ReturnRate,
                Fire = x.Fire == null
                    ? null
                    : new NetWorthGoalFireModel
                    {
                        MonthlyNeed = x.Fire.MonthlyNeed,
                        MonthlyDeposit = x.Fire.MonthlyDeposit,
                        WithdrawalRate = x.Fire.WithdrawalRate,
                        LastsUntilYear = x.Fire.LastsUntilYear,
                        RetirementReturnRate = x.Fire.RetirementReturnRate,
                        LeanPercent = x.Fire.LeanPercent,
                        FatPercent = x.Fire.FatPercent,
                        PartTimeIncome = x.Fire.PartTimeIncome,
                        PartTimeUntilYear = x.Fire.PartTimeUntilYear,
                        RetirementYear = x.Fire.RetirementYear,
                        MainTarget = x.Fire.MainTarget
                    }
            })
            .OrderBy(x => x.Deadline)
            .ToListAsync(cancellationToken);
    }

    private async Task<IList<NetWorthEntryModel>> GetEntries(string userId, CancellationToken cancellationToken)
    {
        return (await context.NetWorthEntries
                .Where(x => x.UserId == userId)
                .Include(x => x.EntryParts)
                .Select(x => new
                {
                    x.Id,
                    x.Date,
                    x.ExchangeRateDate,
                    PartValues = x.EntryParts.Select(y => new { y.NetWorthPartId, y.Value })
                })
                .ToListAsync(cancellationToken))
            .Select(x => new NetWorthEntryModel
            {
                Id = x.Id,
                Date = x.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                ExchangeRateDate = x.ExchangeRateDate,
                PartValues = x.PartValues.ToDictionary(y => y.NetWorthPartId.ToString(), y => y.Value)
            })
            .ToList();
    }

    private async Task<IList<ExchangeRateModel>> GetExchangeRates(IEnumerable<NetWorthPartModel> parts,
        IEnumerable<NetWorthEntryModel> entries, CancellationToken cancellationToken)
    {
        // USD is always included: the dashboard shows the way to the first million dollars.
        var currencies = parts.Select(x => x.Currency).Append("USD").Distinct().ToList();
        var exchangeDates = entries.Select(x => x.ExchangeRateDate).Distinct().ToList();

        return await context.ExchangeRates
            .Where(x => exchangeDates.Contains(x.Date) && currencies.Contains(x.Currency))
            .Select(x => new ExchangeRateModel
            {
                Date = x.Date,
                Currency = x.Currency,
                Rate = x.Rate
            })
            .ToListAsync(cancellationToken);
    }
}
