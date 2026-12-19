using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.Admin;
using Fintrack.App.Features.Admin.Models;
using Microsoft.AspNetCore.Mvc;

namespace Fintrack.Controllers.Admin;

public class PropertyCategoryController(IAdminService adminService) : AdminBaseController
{
    [HttpGet]
    public async Task<IEnumerable<PropertyCategoryModel>> GetCategories(CancellationToken cancellationToken)
    {
        return await adminService.GetPropertyCategoriesAsync(UserId, cancellationToken);
    }

    [HttpPost]
    public async Task Post(PropertyCategoryModel model, CancellationToken cancellationToken)
    {
        await adminService.AddPropertyCategoryAsync(UserId, model, cancellationToken);
    }

    [HttpPut]
    public async Task Put(PropertyCategoryModel model, CancellationToken cancellationToken)
    {
        await adminService.UpdatePropertyCategoryAsync(UserId, model, cancellationToken);
    }
}
