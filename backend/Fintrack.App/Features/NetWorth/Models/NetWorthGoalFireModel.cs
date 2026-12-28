namespace Fintrack.App.Features.NetWorth.Models;

public class NetWorthGoalFireModel
{
    public decimal MonthlyNeed { get; set; }

    public decimal MonthlyDeposit { get; set; }

    public decimal? WithdrawalRate { get; set; }

    public int? LastsUntilYear { get; set; }

    public decimal? RetirementReturnRate { get; set; }

    public decimal LeanPercent { get; set; }

    public decimal FatPercent { get; set; }

    public decimal? PartTimeIncome { get; set; }

    public int? PartTimeUntilYear { get; set; }

    public int? RetirementYear { get; set; }

    public string MainTarget { get; set; }
}
