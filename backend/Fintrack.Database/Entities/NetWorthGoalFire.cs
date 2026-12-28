using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace Fintrack.Database.Entities;

/// <summary>FIRE plan of a goal. Amounts are monthly, in today's money and in the user's currency.</summary>
[Owned]
public class NetWorthGoalFire
{
    [Column(TypeName = "decimal(18,2)")] public decimal MonthlyNeed { get; set; }

    [Column(TypeName = "decimal(18,2)")] public decimal MonthlyDeposit { get; set; }

    /// <summary>Yearly withdrawal in %; null when the capital should last until <see cref="LastsUntilYear" />.</summary>
    [Column(TypeName = "decimal(5,2)")]
    public decimal? WithdrawalRate { get; set; }

    public int? LastsUntilYear { get; set; }

    [Column(TypeName = "decimal(5,2)")] public decimal? RetirementReturnRate { get; set; }

    /// <summary>Lean and Fat needs as % of <see cref="MonthlyNeed" />.</summary>
    [Column(TypeName = "decimal(6,2)")]
    public decimal LeanPercent { get; set; }

    [Column(TypeName = "decimal(6,2)")] public decimal FatPercent { get; set; }

    [Column(TypeName = "decimal(18,2)")] public decimal? PartTimeIncome { get; set; }

    public int? PartTimeUntilYear { get; set; }

    public int? RetirementYear { get; set; }

    [Required] [MaxLength(10)] public string MainTarget { get; set; }
}
