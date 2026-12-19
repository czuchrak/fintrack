using System;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.NetWorth;
using Fintrack.App.Features.NetWorth.Models;
using Microsoft.AspNetCore.Mvc;

namespace Fintrack.Controllers.NetWorth;

public class NetWorthEntryController(INetWorthService netWorthService) : VerifiedUserController
{
    [HttpPost]
    public async Task Post(NetWorthEntryModel model, CancellationToken cancellationToken)
    {
        await netWorthService.AddEntryAsync(UserId, model, cancellationToken);
    }

    [HttpPut]
    public async Task Put(NetWorthEntryModel model, CancellationToken cancellationToken)
    {
        await netWorthService.UpdateEntryAsync(UserId, model, cancellationToken);
    }

    [HttpDelete]
    public async Task Delete(Guid id, CancellationToken cancellationToken)
    {
        await netWorthService.RemoveEntryAsync(UserId, id, cancellationToken);
    }
}
