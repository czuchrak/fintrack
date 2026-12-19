using Fintrack.App.Features.Property.Models;
using FluentValidation;

namespace Fintrack.App.Features.Property;

public sealed class PropertyModelValidator : AbstractValidator<PropertyModel>
{
    public PropertyModelValidator(bool isUpdate)
    {
        if (isUpdate) RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(40);
    }
}

public sealed class PropertyTransactionModelValidator : AbstractValidator<PropertyTransactionModel>
{
    public const decimal MaxValue = 10_000_000;

    public PropertyTransactionModelValidator(bool isUpdate)
    {
        if (isUpdate) RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.PropertyId).NotEmpty();
        RuleFor(x => x.CategoryId).NotEmpty();
        RuleFor(x => x.Date).NotEmpty();
        RuleFor(x => x.Value).InclusiveBetween(-MaxValue, MaxValue);
        RuleFor(x => x.Details).MaximumLength(50);
    }
}
