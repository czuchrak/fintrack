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
        RuleFor(x => x.Deadline).NotEmpty().When(x => x.Fire == null);
        RuleFor(x => x.Value).InclusiveBetween(0, 10_000_000);
        RuleFor(x => x.ReturnRate).InclusiveBetween(-100, 99.99m);
        RuleFor(x => x.Fire).SetValidator(new NetWorthGoalFireModelValidator()).When(x => x.Fire != null);
    }
}

public sealed class NetWorthGoalFireModelValidator : AbstractValidator<NetWorthGoalFireModel>
{
    public static readonly string[] Targets = ["lean", "classic", "fat", "barista", "coast"];

    private const decimal MaxMonthly = 1_000_000;
    private const int MinYear = 2000;
    private const int MaxYear = 2200;

    public NetWorthGoalFireModelValidator()
    {
        RuleFor(x => x.MonthlyNeed).GreaterThan(0).LessThanOrEqualTo(MaxMonthly);
        RuleFor(x => x.MonthlyDeposit).InclusiveBetween(0, MaxMonthly);
        RuleFor(x => x.LeanPercent).InclusiveBetween(1, 100);
        RuleFor(x => x.FatPercent).InclusiveBetween(100, 1000);

        RuleFor(x => x.WithdrawalRate).NotNull().InclusiveBetween(0.1m, 100).When(x => x.LastsUntilYear == null);
        RuleFor(x => x.WithdrawalRate).Null().When(x => x.LastsUntilYear != null);
        RuleFor(x => x.LastsUntilYear).InclusiveBetween(MinYear, MaxYear);
        RuleFor(x => x.RetirementReturnRate).NotNull().InclusiveBetween(-99, 99.99m)
            .When(x => x.LastsUntilYear != null);

        RuleFor(x => x.PartTimeIncome).NotNull().When(x => x.PartTimeUntilYear != null || x.MainTarget == "barista");
        RuleFor(x => x.PartTimeIncome).GreaterThan(0).LessThanOrEqualTo(MaxMonthly);
        RuleFor(x => x.PartTimeUntilYear).NotNull().When(x => x.PartTimeIncome != null);
        RuleFor(x => x.PartTimeUntilYear).InclusiveBetween(MinYear, MaxYear);

        RuleFor(x => x.RetirementYear).NotNull().When(x => x.MainTarget == "coast");
        RuleFor(x => x.RetirementYear).InclusiveBetween(MinYear, MaxYear);
        RuleFor(x => x.RetirementYear).LessThan(x => x.LastsUntilYear)
            .When(x => x.RetirementYear != null && x.LastsUntilYear != null);

        RuleFor(x => x.MainTarget).NotEmpty().Must(x => Targets.Contains(x))
            .WithMessage("Main target must be one of: " + string.Join(", ", Targets) + ".");
    }
}
