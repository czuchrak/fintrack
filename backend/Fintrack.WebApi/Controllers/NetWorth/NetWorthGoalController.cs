using System;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.NetWorth;
using Fintrack.App.Features.NetWorth.Models;
using Microsoft.AspNetCore.Mvc;

namespace Fintrack.Controllers.NetWorth;

public class NetWorthGoalController(INetWorthService netWorthService) : VerifiedUserController
{
    [HttpPost]
    public async Task Post(NetWorthGoalModel model, CancellationToken cancellationToken)
    {
        await netWorthService.AddGoalAsync(UserId, model, cancellationToken);
    }

    [HttpPut]
    public async Task Put(NetWorthGoalModel model, CancellationToken cancellationToken)
    {
        await netWorthService.UpdateGoalAsync(UserId, model, cancellationToken);
    }

    [HttpDelete]
    public async Task Delete(Guid id, CancellationToken cancellationToken)
    {
        await netWorthService.RemoveGoalAsync(UserId, id, cancellationToken);
    }
}
