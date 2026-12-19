using System.ComponentModel.DataAnnotations;

namespace Fintrack.App.Features.NetWorth.Models;

public class NetWorthPartModel
{
    public Guid? Id { get; set; }

    [Required] public string Name { get; set; }

    [Required] public string Type { get; set; }

    [Required] public bool IsVisible { get; set; }

    [Required] public int Order { get; set; }

    [Required] public string Currency { get; set; }

    /// <summary>Icon key chosen in the UI; null means the UI picks one.</summary>
    public string Icon { get; set; }
}