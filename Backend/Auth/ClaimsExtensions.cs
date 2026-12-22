using System.Security.Claims;

namespace Backend.Auth
{
    // Reading the signed-in user out of the token. The approval workflow needs
    // the id, the name and the role on several endpoints, so they are read the
    // same way everywhere rather than once per controller.
    public static class ClaimsExtensions
    {
        public static int UserId(this ClaimsPrincipal user) =>
            int.TryParse(user.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id) ? id : 0;

        // FullName is put in the token at sign-in; the username is the fallback.
        public static string FullName(this ClaimsPrincipal user) =>
            user.FindFirst("FullName")?.Value
            ?? user.FindFirst(ClaimTypes.Name)?.Value
            ?? string.Empty;

        public static string RoleName(this ClaimsPrincipal user) =>
            user.FindFirst(ClaimTypes.Role)?.Value
            ?? user.FindFirst("role")?.Value
            ?? string.Empty;

        public static bool IsAdmin(this ClaimsPrincipal user) =>
            string.Equals(user.RoleName(), "Admin", StringComparison.OrdinalIgnoreCase);
    }
}
