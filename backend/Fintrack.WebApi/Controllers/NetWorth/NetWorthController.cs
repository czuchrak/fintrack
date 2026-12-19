using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.NetWorth;
using Fintrack.App.Features.NetWorth.Models;
using Microsoft.AspNetCore.Mvc;

namespace Fintrack.Controllers.NetWorth;

public class NetWorthController(INetWorthService netWorthService) : VerifiedUserController
{
    [HttpGet]
    public async Task<NetWorthModel> Get(CancellationToken cancellationToken)
    {
        return await netWorthService.GetAsync(UserId, cancellationToken);
    }
}
