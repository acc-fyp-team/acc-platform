using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Who turned up, on which project, on which day.
    // Base route: /api/attendance
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class AttendanceController : ControllerBase
    {
        private readonly IAttendanceService _service;
        private readonly IPermissionService _permissions;
        private readonly IAuditService _audit;

        public AttendanceController(
            IAttendanceService service,
            IPermissionService permissions,
            IAuditService audit)
        {
            _service = service;
            _permissions = permissions;
            _audit = audit;
        }

        // GET: /api/attendance  = the project picker
        [HttpGet]
        [RequirePermission("Attendance", "View")]
        public async Task<IActionResult> GetCards() => Ok(await _service.GetProjectCardsAsync());

        // GET: /api/attendance/5?date=2026-12-30
        [HttpGet("{projectId}")]
        [RequirePermission("Attendance", "View")]
        public async Task<IActionResult> GetSheet(int projectId, [FromQuery] DateOnly? date)
        {
            var result = await _service.GetSheetAsync(projectId, date, await CanSeeWagesAsync());

            return result.Success
                ? Ok(result.Data)
                : StatusCode(result.StatusCode, new { message = result.Error });
        }

        // POST: /api/attendance/5
        [HttpPost("{projectId}")]
        [RequirePermission("Attendance", "Mark")]
        public async Task<IActionResult> Save(int projectId, [FromBody] MarkAttendanceDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.SaveAsync(projectId, dto, await CanSeeWagesAsync());
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            var sheet = result.Data!;

            await _audit.RecordAsync("Updated", "Attendance",
                $"Marked attendance for {sheet.ProjectTitle} on {dto.Date:d MMMM yyyy}: " +
                $"{sheet.PresentCount} present, {sheet.AbsentCount} absent",
                User.UserId(), User.FullName(), User.RoleName(),
                projectId, sheet.ProjectTitle);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(sheet);
        }

        // The wage shown on the sheet is the placement's own figure, so it is
        // the assignments module that decides whether this person may see it.
        private async Task<bool> CanSeeWagesAsync() =>
            User.IsAdmin() ||
            await _permissions.HasPermissionAsync(User.UserId(), "Assignments", "View");
    }
}
