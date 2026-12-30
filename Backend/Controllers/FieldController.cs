using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // What a site engineer sees and does on their own site.
    // Base route: /api/field
    //
    // Nothing here takes a user id from the request. It is read from the token
    // every time, so asking for somebody else's site is not something the
    // request can express.
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class FieldController : ControllerBase
    {
        private readonly IFieldService _service;
        private readonly IAuditService _audit;

        public FieldController(IFieldService service, IAuditService audit)
        {
            _service = service;
            _audit = audit;
        }

        // GET: /api/field/my-site
        [HttpGet("my-site")]
        [RequirePermission("Field", "View")]
        public async Task<IActionResult> MySite() =>
            Ok(await _service.GetMySiteAsync(User.UserId()));

        // GET: /api/field/site-info/5
        [HttpGet("site-info/{projectId}")]
        [RequirePermission("Field", "View")]
        public async Task<IActionResult> SiteInfo(int projectId)
        {
            var info = await _service.GetSiteInfoAsync(User.UserId(), projectId);

            // A site that is not theirs answers the same as one that does not
            // exist. Telling them apart would say which projects are out there.
            return info is null
                ? NotFound(new { message = "Site not found." })
                : Ok(info);
        }

        // GET: /api/field/sheet/5?date=2026-12-30
        [HttpGet("sheet/{projectId}")]
        [RequirePermission("Field", "View")]
        public async Task<IActionResult> Sheet(int projectId, [FromQuery] DateOnly? date)
        {
            var sheet = await _service.GetSheetAsync(User.UserId(), projectId, date);

            return sheet is null
                ? NotFound(new { message = "Site not found." })
                : Ok(sheet);
        }

        // POST: /api/field/attendance/5
        [HttpPost("attendance/{projectId}")]
        [RequirePermission("Field", "Manage")]
        public async Task<IActionResult> MarkAttendance(
            int projectId, [FromBody] MarkAttendanceDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var (sheet, error) = await _service.MarkAttendanceAsync(User.UserId(), projectId, dto);

            // No sheet and no message means it was not their site.
            if (sheet is null && error is null)
                return NotFound(new { message = "Site not found." });

            if (sheet is null)
                return BadRequest(new { message = error });

            await RecordAsync("Updated",
                $"Marked attendance from the field for {sheet.ProjectTitle} on " +
                $"{dto.Date:d MMMM yyyy}: {sheet.PresentCount} present, {sheet.AbsentCount} absent",
                projectId, sheet.ProjectTitle);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(sheet);
        }

        // GET: /api/field/phases/5
        [HttpGet("phases/{projectId}")]
        [RequirePermission("Field", "View")]
        public async Task<IActionResult> Phases(int projectId)
        {
            var phases = await _service.GetPhasesAsync(User.UserId(), projectId);

            return phases is null
                ? NotFound(new { message = "Site not found." })
                : Ok(phases);
        }

        // POST: /api/field/progress/5
        [HttpPost("progress/{projectId}")]
        [RequirePermission("Field", "Manage")]
        public async Task<IActionResult> UpdateProgress(
            int projectId, [FromBody] FieldProgressDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var (phases, error) = await _service.UpdateProgressAsync(User.UserId(), projectId, dto);

            if (phases is null && error is null)
                return NotFound(new { message = "Site not found." });

            if (phases is null)
                return BadRequest(new { message = error });

            var phase = phases.FirstOrDefault(p => p.PhaseID == dto.PhaseID);

            await RecordAsync("Updated",
                $"Set {phase?.Name ?? "a phase"} to {dto.Progress}% from the field",
                projectId, phase?.Name ?? string.Empty);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(phases);
        }

        // GET: /api/field/request-options/5
        [HttpGet("request-options/{projectId}")]
        [RequirePermission("Field", "View")]
        public async Task<IActionResult> RequestOptions(int projectId)
        {
            var options = await _service.GetRequestOptionsAsync(User.UserId(), projectId);

            return options is null
                ? NotFound(new { message = "Site not found." })
                : Ok(options);
        }

        // POST: /api/field/material-request/5
        [HttpPost("material-request/{projectId}")]
        [RequirePermission("Field", "Manage")]
        public async Task<IActionResult> CreateRequest(
            int projectId, [FromBody] CreateMaterialRequestDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var (request, error) = await _service.CreateRequestAsync(
                User.UserId(), User.FullName(), projectId, dto);

            if (request is null && error is null)
                return NotFound(new { message = "Site not found." });

            if (request is null)
                return BadRequest(new { message = error });

            await RecordAsync("Created",
                $"Requested {request.Quantity:0.##} {request.Unit} of {request.MaterialName} " +
                $"from the field for {request.ProjectTitle}",
                request.RequestID, request.MaterialName);

            if (transaction is not null) await transaction.CommitAsync();

            return StatusCode(201, request);
        }

        // GET: /api/field/my-requests
        [HttpGet("my-requests")]
        [RequirePermission("Field", "View")]
        public async Task<IActionResult> MyRequests() =>
            Ok(await _service.GetMyRequestsAsync(User.UserId()));

        // DELETE: /api/field/material-request/5
        [HttpDelete("material-request/{id}")]
        [RequirePermission("Field", "Manage")]
        public async Task<IActionResult> CancelRequest(int id)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var (request, error) = await _service.CancelRequestAsync(User.UserId(), id);
            if (request is null)
                return BadRequest(new { message = error });

            await RecordAsync("Deleted",
                $"Withdrew the request for {request.Quantity:0.##} {request.Unit} of " +
                $"{request.MaterialName} on {request.ProjectTitle}",
                id, request.MaterialName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "Request withdrawn." });
        }

        // Everything this controller records happened on site, which is why
        // the module says so rather than naming the screen it touched.
        private Task RecordAsync(string action, string summary, int targetId, string targetName) =>
            _audit.RecordAsync(action, "Field", summary,
                User.UserId(), User.FullName(), User.RoleName(), targetId, targetName);
    }
}
