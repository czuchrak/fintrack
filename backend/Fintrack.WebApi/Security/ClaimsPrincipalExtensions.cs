using System.Security.Claims;

namespace Fintrack.Security;

public static class ClaimsPrincipalExtensions
{
    public const string UserIdClaim = "user_id";
    public const string EmailVerifiedClaim = "email_verified";

    public static string GetUserId(this ClaimsPrincipal user)
    {
        return user.FindFirst(UserIdClaim)?.Value;
    }

    public static string GetEmail(this ClaimsPrincipal user)
    {
        return user.FindFirst(ClaimTypes.Email)?.Value ?? user.FindFirst("email")?.Value;
    }

    public static bool HasVerifiedEmail(this ClaimsPrincipal user)
    {
        return string.Equals(user.FindFirst(EmailVerifiedClaim)?.Value, "true",
            System.StringComparison.OrdinalIgnoreCase);
    }
}
