using Fintrack.App.Common;
using Fintrack.App.Features.Admin.Models;
using Fintrack.App.Features.Property.Models;
using Fintrack.Database;
using Fintrack.Database.Entities;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.EntityFrameworkCore;

namespace Fintrack.App.Features.Property;

public interface IPropertyService
{
    Task<IEnumerable<PropertyModel>> GetAllAsync(string userId, CancellationToken cancellationToken = default);
    Task<PropertyDetailsModel> GetDetailsAsync(string userId, Guid propertyId,
        CancellationToken cancellationToken = default);

    Task AddAsync(string userId, PropertyModel model, CancellationToken cancellationToken = default);
    Task UpdateAsync(string userId, PropertyModel model, CancellationToken cancellationToken = default);
    Task RemoveAsync(string userId, Guid propertyId, CancellationToken cancellationToken = default);

    Task AddTransactionAsync(string userId, PropertyTransactionModel model,
        CancellationToken cancellationToken = default);
    Task UpdateTransactionAsync(string userId, PropertyTransactionModel model,
        CancellationToken cancellationToken = default);
    Task RemoveTransactionAsync(string userId, Guid propertyId, Guid transactionId,
        CancellationToken cancellationToken = default);
}

public class PropertyService(DatabaseContext context) : IPropertyService
{
    private static readonly PropertyModelValidator AddValidator = new(false);
    private static readonly PropertyModelValidator UpdateValidator = new(true);
    private static readonly PropertyTransactionModelValidator AddTransactionValidator = new(false);
    private static readonly PropertyTransactionModelValidator UpdateTransactionValidator = new(true);

    public async Task<IEnumerable<PropertyModel>> GetAllAsync(string userId,
        CancellationToken cancellationToken = default)
    {
        return await context.Properties
            .Where(x => x.UserId == userId)
            .Select(x => new PropertyModel
            {
                Id = x.Id,
                Name = x.Name,
                IsActive = x.IsActive
            })
            .OrderBy(x => x.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<PropertyDetailsModel> GetDetailsAsync(string userId, Guid propertyId,
        CancellationToken cancellationToken = default)
    {
        var property = await GetOwnedProperty(userId, propertyId, cancellationToken);

        var transactions = await context.PropertyTransactions
            .Where(x => x.PropertyId == propertyId)
            .Select(x => new PropertyTransactionModel
            {
                Id = x.Id,
                CategoryId = x.CategoryId,
                PropertyId = x.PropertyId,
                Date = x.Date,
                Value = x.Value,
                Details = x.Details
            })
            .ToListAsync(cancellationToken);

        var categories = await context.PropertyCategories
            .Select(x => new PropertyCategoryModel
            {
                Id = x.Id,
                Name = x.Name,
                Type = x.Type,
                IsCost = x.IsCost
            })
            .ToListAsync(cancellationToken);

        return new PropertyDetailsModel
        {
            Id = property.Id,
            Name = property.Name,
            IsActive = property.IsActive,
            Transactions = transactions,
            Categories = categories
        };
    }

    public async Task AddAsync(string userId, PropertyModel model, CancellationToken cancellationToken = default)
    {
        await AddValidator.ValidateAndThrowAsync(model, cancellationToken);

        context.Add(new Database.Entities.Property
        {
            Name = model.Name,
            UserId = userId,
            IsActive = model.IsActive
        });

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(string userId, PropertyModel model, CancellationToken cancellationToken = default)
    {
        await UpdateValidator.ValidateAndThrowAsync(model, cancellationToken);

        var property = await GetOwnedProperty(userId, model.Id!.Value, cancellationToken);
        property.Name = model.Name;
        property.IsActive = model.IsActive;

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveAsync(string userId, Guid propertyId, CancellationToken cancellationToken = default)
    {
        var property = await GetOwnedProperty(userId, propertyId, cancellationToken);

        context.Remove(property);
        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task AddTransactionAsync(string userId, PropertyTransactionModel model,
        CancellationToken cancellationToken = default)
    {
        await AddTransactionValidator.ValidateAndThrowAsync(model, cancellationToken);

        var property = await GetOwnedProperty(userId, model.PropertyId, cancellationToken);
        await EnsureCategoryExists(model.CategoryId, cancellationToken);

        context.Add(new PropertyTransaction
        {
            CategoryId = model.CategoryId,
            PropertyId = property.Id,
            Date = model.Date,
            Value = model.Value,
            Details = model.Details
        });

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateTransactionAsync(string userId, PropertyTransactionModel model,
        CancellationToken cancellationToken = default)
    {
        await UpdateTransactionValidator.ValidateAndThrowAsync(model, cancellationToken);

        var property = await GetOwnedProperty(userId, model.PropertyId, cancellationToken);
        await EnsureCategoryExists(model.CategoryId, cancellationToken);

        var propertyTransaction = await GetTransaction(property.Id, model.Id!.Value, cancellationToken);
        propertyTransaction.CategoryId = model.CategoryId;
        propertyTransaction.Date = model.Date.Date;
        propertyTransaction.Value = model.Value;
        propertyTransaction.Details = model.Details;

        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveTransactionAsync(string userId, Guid propertyId, Guid transactionId,
        CancellationToken cancellationToken = default)
    {
        var property = await GetOwnedProperty(userId, propertyId, cancellationToken);
        var propertyTransaction = await GetTransaction(property.Id, transactionId, cancellationToken);

        context.PropertyTransactions.Remove(propertyTransaction);
        await context.SaveChangesAsync(cancellationToken);
    }

    private async Task<Database.Entities.Property> GetOwnedProperty(string userId, Guid propertyId,
        CancellationToken cancellationToken)
    {
        return await context.Properties
                   .SingleOrDefaultAsync(x => x.Id == propertyId && x.UserId == userId, cancellationToken)
               ?? throw new NotFoundException("Property not found.");
    }

    private async Task<PropertyTransaction> GetTransaction(Guid propertyId, Guid transactionId,
        CancellationToken cancellationToken)
    {
        return await context.PropertyTransactions
                   .SingleOrDefaultAsync(x => x.Id == transactionId && x.PropertyId == propertyId,
                       cancellationToken)
               ?? throw new NotFoundException("Property transaction not found.");
    }

    private async Task EnsureCategoryExists(Guid categoryId, CancellationToken cancellationToken)
    {
        if (!await context.PropertyCategories.AnyAsync(x => x.Id == categoryId, cancellationToken))
            throw new ValidationException([
                new ValidationFailure(nameof(PropertyTransactionModel.CategoryId), "Unknown property category.")
            ]);
    }
}
