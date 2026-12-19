using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.Property;
using Fintrack.App.Features.Property.Models;
using Microsoft.AspNetCore.Mvc;

namespace Fintrack.Controllers.Property;

public class PropertyController(IPropertyService propertyService) : VerifiedUserController
{
    [HttpGet]
    public async Task<IEnumerable<PropertyModel>> Get(CancellationToken cancellationToken)
    {
        return await propertyService.GetAllAsync(UserId, cancellationToken);
    }

    [HttpPost]
    public async Task Post(PropertyModel model, CancellationToken cancellationToken)
    {
        await propertyService.AddAsync(UserId, model, cancellationToken);
    }

    [HttpPut]
    public async Task Put(PropertyModel model, CancellationToken cancellationToken)
    {
        await propertyService.UpdateAsync(UserId, model, cancellationToken);
    }

    [HttpDelete]
    public async Task Delete(Guid id, CancellationToken cancellationToken)
    {
        await propertyService.RemoveAsync(UserId, id, cancellationToken);
    }

    [HttpGet]
    [Route("details")]
    public async Task<PropertyDetailsModel> GetPropertyDetails(Guid id, CancellationToken cancellationToken)
    {
        return await propertyService.GetDetailsAsync(UserId, id, cancellationToken);
    }
}
