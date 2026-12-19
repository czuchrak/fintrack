using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.Profile;
using Fintrack.App.Features.Profile.Models;
using Fintrack.App.Models;
using Fintrack.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Fintrack.Controllers.User;

public class UserController(IProfileService profileService, IUserDataService userDataService) : BaseController
{
    [HttpGet]
    public async Task<UserModel> Get(CancellationToken cancellationToken)
    {
        return await profileService.GetOrCreateUserAsync(UserId, User.GetEmail(), cancellationToken);
    }

    [HttpDelete]
    public async Task Delete(CancellationToken cancellationToken)
    {
        await profileService.DeleteUserAsync(UserId, cancellationToken);
    }

    [HttpPost]
    [Route("message")]
    [EnableRateLimiting(RateLimitPolicies.Contact)]
    public async Task Message(MessageModel message, CancellationToken cancellationToken)
    {
        await profileService.SendMessageAsync(UserId, User.GetEmail(), message, cancellationToken);
    }

    [HttpPost]
    [Route("notifications/[action]")]
    public async Task MarkAsRead(Guid notificationId, CancellationToken cancellationToken)
    {
        await profileService.MarkNotificationAsReadAsync(UserId, notificationId, cancellationToken);
    }

    [HttpPost]
    [Route("settings")]
    public async Task Settings(string name, bool value, CancellationToken cancellationToken)
    {
        await profileService.SetSettingAsync(UserId, name, value, cancellationToken);
    }

    [HttpPost]
    [Route("language")]
    public async Task Language(string value, CancellationToken cancellationToken)
    {
        await profileService.SetLanguageAsync(UserId, value, cancellationToken);
    }

    [HttpPost]
    [Route("mailVerificationSent")]
    public async Task SetMailVerificationSent(CancellationToken cancellationToken)
    {
        await profileService.SetMailVerificationSentAsync(UserId, cancellationToken);
    }

    [HttpGet("export")]
    [EnableRateLimiting(RateLimitPolicies.DataTransfer)]
    public async Task<IActionResult> Export(CancellationToken cancellationToken)
    {
        var fileModel = await userDataService.ExportAsync(UserId, cancellationToken);
        return File(fileModel.Content, fileModel.ContentType, fileModel.FileName);
    }

    [HttpPost("import")]
    [EnableRateLimiting(RateLimitPolicies.DataTransfer)]
    [RequestSizeLimit(UserDataService.MaxFileSize + 64 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = UserDataService.MaxFileSize + 64 * 1024)]
    public async Task<IActionResult> Import(IFormFile file, CancellationToken cancellationToken)
    {
        if (file == null || file.Length == 0) return BadRequest("File not selected or empty.");
        if (file.Length > UserDataService.MaxFileSize) return BadRequest("File is too large.");

        using var memoryStream = new MemoryStream();
        await file.CopyToAsync(memoryStream, cancellationToken);

        var result = await userDataService.ImportAsync(UserId, memoryStream.ToArray(), cancellationToken);

        return Ok(new
        {
            result.PartsAdded,
            result.EntriesAdded,
            result.PropertiesAdded,
            result.PropertyTransactionsAdded,
            result.Errors
        });
    }
}
