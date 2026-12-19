using System.Globalization;
using Fintrack.App.Features.NetWorth.Models;
using FluentValidation;

namespace Fintrack.App.Features.NetWorth;

public sealed class NetWorthEntryModelValidator : AbstractValidator<NetWorthEntryModel>
{
    public const decimal MaxValue = 100_000_000;

    public NetWorthEntryModelValidator(bool isUpdate)
    {
        if (isUpdate) RuleFor(x => x.Id).NotEmpty();
        else
            RuleFor(x => x.Date).NotEmpty()
                .Must(x => DateTime.TryParse(x, CultureInfo.InvariantCulture, out _))
                .WithMessage("Invalid date.");

        RuleFor(x => x.PartValues).NotNull();
        RuleForEach(x => x.PartValues).ChildRules(part =>
        {
            part.RuleFor(x => x.Key).Must(x => Guid.TryParse(x, out _)).WithMessage("Invalid part id.");
            part.RuleFor(x => x.Value).InclusiveBetween(-MaxValue, MaxValue);
        });
    }
}

public sealed class NetWorthPartModelValidator : AbstractValidator<NetWorthPartModel>
{
    public static readonly string[] Types = ["asset", "liability"];

    public NetWorthPartModelValidator(bool isUpdate)
    {
        if (isUpdate) RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(40);
        RuleFor(x => x.Type).NotEmpty()
            .Must(x => Types.Contains(x, StringComparer.OrdinalIgnoreCase))
            .WithMessage("Type must be 'asset' or 'liability'.");
        RuleFor(x => x.Currency).NotEmpty().Length(3);
        RuleFor(x => x.Icon).Matches(IconPattern).WithMessage("Invalid icon.").When(x => x.Icon != null);
    }

    /// <summary>Icon keys are kebab-case identifiers owned by the frontend, e.g. "piggy-bank".</summary>
    public const string IconPattern = "^[a-z][a-z0-9-]{0,29}$";
}

public sealed class NetWorthGoalModelValidator : AbstractValidator<NetWorthGoalModel>
{
    public NetWorthGoalModelValidator(bool isUpdate)
    {
        if (isUpdate) RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(40);
        RuleFor(x => x.Parts).NotEmpty();
        RuleFor(x => x.Deadline).NotEmpty();
        RuleFor(x => x.Value).InclusiveBetween(0, 10_000_000);
        RuleFor(x => x.ReturnRate).InclusiveBetween(-100, 99.99m);
    }
}
