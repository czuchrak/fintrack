using System.ComponentModel.DataAnnotations;

namespace Fintrack.App.Features.NetWorth.Models;

public class NetWorthGoalModel
{
    public Guid? Id { get; set; }

    [Required] public IEnumerable<Guid> Parts { get; set; }

    /// <summary>Required unless <see cref="Fire" /> is set.</summary>
    public DateTime? Deadline { get; set; }

    [Required] public decimal Value { get; set; }

    [Required] public decimal ReturnRate { get; set; }

    [Required] public string Name { get; set; }

    /// <summary>Makes it a FIRE goal; Value and Deadline are then ignored.</summary>
    public NetWorthGoalFireModel Fire { get; set; }
}