using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.Admin;
using Fintrack.App.Features.Admin.Models;
using Microsoft.AspNetCore.Mvc;

namespace Fintrack.Controllers.Admin;

public class LogsController(IAdminService adminService) : AdminBaseController
{
    [HttpGet]
    public async Task<IEnumerable<LogModel>> GetLogs(int limit = AdminService.DefaultLogsLimit,
        CancellationToken cancellationToken = default)
    {
        return await adminService.GetLogsAsync(UserId, limit, cancellationToken);
    }

    [HttpDelete]
    public async Task DeleteLogs(CancellationToken cancellationToken)
    {
        await adminService.DeleteLogsAsync(UserId, cancellationToken);
    }
}
