using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.Admin;
using Fintrack.App.Features.Admin.Models;
using Microsoft.AspNetCore.Mvc;

namespace Fintrack.Controllers.Admin;

public class UsersController(IAdminService adminService) : AdminBaseController
{
    [HttpGet]
    public async Task<IEnumerable<UserModel>> GetUsers(CancellationToken cancellationToken)
    {
        return await adminService.GetUsersAsync(UserId, cancellationToken);
    }
}
