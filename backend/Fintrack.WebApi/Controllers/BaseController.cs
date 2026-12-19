using Fintrack.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Fintrack.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public abstract class BaseController : ControllerBase, IActionFilter
{
    protected string UserId => User.GetUserId();

    [NonAction]
    public void OnActionExecuting(ActionExecutingContext context)
    {
        if (string.IsNullOrEmpty(UserId)) context.Result = Forbid();
    }

    [NonAction]
    public void OnActionExecuted(ActionExecutedContext context)
    {
    }
}

[Authorize(Policy = Policies.VerifiedEmail)]
public abstract class VerifiedUserController : BaseController;

[Authorize(Policy = Policies.Admin)]
[Route("api/admin/[controller]")]
public abstract class AdminBaseController : BaseController;
