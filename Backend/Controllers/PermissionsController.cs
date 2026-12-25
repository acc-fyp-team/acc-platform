using System.Security.Claims;
using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // User permissions (Control Unit). Base route: /api/permissions
    // [Authorize] means a valid token is required for everything here.
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class PermissionsController : ControllerBase
    {
        private readonly IPermissionService _service;
        private readonly IUserService _users;
        private readonly IAuditService _audit;

        // The users service is here only so an audit line can name the person
        // whose access changed, rather than just their id.
        public PermissionsController(
            IPermissionService service,
            IUserService users,
            IAuditService audit)
        {
            _service = service;
            _users = users;
            _audit = audit;
        }

        // GET: /api/permissions/catalog
        // The modules and actions that exist, grouped for the screen. Signed-in
        // users can read it: it is the shape of the system, not anybody's access.
        [HttpGet("catalog")]
        public IActionResult GetCatalog() => Ok(_service.GetCatalog());

        // GET: /api/permissions/counts
        // How many modules each user can open, as a userId -> count map. The
        // Control Unit list needs it for every user at once, so this is one call
        // instead of one per user. Admin only: it describes other people's access.
        [HttpGet("counts")]
        [AdminOnly]
        public async Task<IActionResult> GetCounts() =>
            Ok(await _service.GetModuleCountsAsync());

        // GET: /api/permissions/user/5
        // Users may read their own permissions (their menu needs them).
        // Admins may read anyone's.
        [HttpGet("user/{userId}")]
        public async Task<IActionResult> GetForUser(int userId)
        {
            if (!IsAdmin() && userId != CurrentUserId())
                return StatusCode(403, new { message = "You can only view your own permissions." });

            return Ok(await _service.GetUserPermissionsAsync(userId));
        }

        // GET: /api/permissions/me  = a shortcut for "my own permissions"
        [HttpGet("me")]
        public async Task<IActionResult> GetMine() =>
            Ok(await _service.GetUserPermissionsAsync(CurrentUserId()));

        // PUT: /api/permissions  = grant or remove one permission (Admin only)
        [HttpPut]
        [AdminOnly]
        public async Task<IActionResult> Set([FromBody] SetPermissionDto dto)
        {
            // The module and the action are checked together, because an action is
            // only real inside a module that offers it: "Attendance / Delete" is as
            // wrong as a module that does not exist.
            if (PermissionCatalog.FindModule(dto.Module) is null)
                return BadRequest(new { message = "Unknown module.", field = "module" });

            if (!PermissionCatalog.IsValid(dto.Module, dto.Action))
                return BadRequest(new { message = $"The {dto.Module} module has no {dto.Action} action.", field = "action" });

            // Who a change was made to belongs in the line, so the person is
            // read before it is applied.
            var target = await _users.GetByIdAsync(dto.UserID);
            var who = target?.FullName ?? $"user #{dto.UserID}";

            // The change and its audit line share one transaction, so the
            // record cannot be written without the trail saying who did it.
            await using var transaction = await _audit.BeginIfNeededAsync();

            await _service.SetPermissionAsync(dto);

            var verb = dto.IsAllowed ? "Allowed" : "Removed";
            var note = dto.IsAllowed && dto.RequiresApproval ? " (approval needed)" : "";

            await _audit.RecordAsync(
                "Changed", "Permissions",
                $"{verb} {dto.Module} {dto.Action} for {who}{note}",
                User.UserId(), User.FullName(), User.RoleName(),
                dto.UserID, who);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "Permission updated." });
        }

        private int CurrentUserId() =>
            int.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id) ? id : 0;

        private bool IsAdmin() =>
            string.Equals(User.FindFirst(ClaimTypes.Role)?.Value, "Admin", StringComparison.OrdinalIgnoreCase);
    }
}
