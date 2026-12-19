using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.Admin;
using Fintrack.App.Models;
using Fintrack.Security;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Fintrack.Controllers.Admin;

public class RatesController(IAdminService adminService) : AdminBaseController
{
    [HttpGet]
    public async Task<IEnumerable<ExchangeRateModel>> GetRates(CancellationToken cancellationToken)
    {
        return await adminService.GetExchangeRatesAsync(UserId, cancellationToken);
    }

    [HttpPost]
    [EnableRateLimiting(RateLimitPolicies.AdminHeavy)]
    public async Task<IActionResult> FillExchangeRates(CancellationToken cancellationToken)
    {
        await adminService.RefillExchangeRatesAsync(UserId, cancellationToken);
        return Ok();
    }
}
