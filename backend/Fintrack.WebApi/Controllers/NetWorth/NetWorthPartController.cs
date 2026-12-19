using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.NetWorth;
using Fintrack.App.Features.NetWorth.Models;
using Microsoft.AspNetCore.Mvc;

namespace Fintrack.Controllers.NetWorth;

public class NetWorthPartController(INetWorthService netWorthService) : VerifiedUserController
{
    [HttpPost]
    public async Task Post(NetWorthPartModel model, CancellationToken cancellationToken)
    {
        await netWorthService.AddPartAsync(UserId, model, cancellationToken);
    }

    [HttpPut]
    public async Task Put(NetWorthPartModel model, CancellationToken cancellationToken)
    {
        await netWorthService.UpdatePartAsync(UserId, model, cancellationToken);
    }

    [HttpDelete]
    public async Task Delete(Guid id, CancellationToken cancellationToken)
    {
        await netWorthService.RemovePartAsync(UserId, id, cancellationToken);
    }

    [HttpPost]
    [Route("[action]")]
    public async Task Order(IEnumerable<Guid> ids, CancellationToken cancellationToken)
    {
        await netWorthService.ChangePartsOrderAsync(UserId, ids, cancellationToken);
    }
}
