using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.Admin;
using Fintrack.App.Features.Admin.Models;
using Microsoft.AspNetCore.Mvc;

namespace Fintrack.Controllers.Admin;

public class NotificationsController(IAdminService adminService) : AdminBaseController
{
    [HttpGet]
    public async Task<IEnumerable<NotificationModel>> Get(CancellationToken cancellationToken)
    {
        return await adminService.GetNotificationsAsync(UserId, cancellationToken);
    }

    [HttpPost]
    public async Task Post(NotificationModel model, CancellationToken cancellationToken)
    {
        await adminService.AddNotificationAsync(UserId, model, cancellationToken);
    }

    [HttpPut]
    public async Task Put(NotificationModel model, CancellationToken cancellationToken)
    {
        await adminService.UpdateNotificationAsync(UserId, model, cancellationToken);
    }

    [HttpPost]
    [Route("[action]")]
    public async Task Duplicate(Guid id, CancellationToken cancellationToken)
    {
        await adminService.DuplicateNotificationAsync(UserId, id, cancellationToken);
    }

    [HttpDelete]
    public async Task Delete(Guid id, CancellationToken cancellationToken)
    {
        await adminService.DeleteNotificationAsync(UserId, id, cancellationToken);
    }
}
