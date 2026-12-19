using System;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.Property;
using Fintrack.App.Features.Property.Models;
using Microsoft.AspNetCore.Mvc;

namespace Fintrack.Controllers.Property;

public class PropertyTransactionController(IPropertyService propertyService) : VerifiedUserController
{
    [HttpPost]
    public async Task Post(PropertyTransactionModel model, CancellationToken cancellationToken)
    {
        await propertyService.AddTransactionAsync(UserId, model, cancellationToken);
    }

    [HttpPut]
    public async Task Put(PropertyTransactionModel model, CancellationToken cancellationToken)
    {
        await propertyService.UpdateTransactionAsync(UserId, model, cancellationToken);
    }

    [HttpDelete]
    public async Task Delete(Guid propertyId, Guid transactionId, CancellationToken cancellationToken)
    {
        await propertyService.RemoveTransactionAsync(UserId, propertyId, transactionId, cancellationToken);
    }
}
