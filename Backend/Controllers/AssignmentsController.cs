using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Who is working on which project, and on what terms.
    // Base route: /api/assignments
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class AssignmentsController : ControllerBase
    {
        private readonly IAssignmentService _service;
        private readonly IPermissionService _permissions;
        private readonly IPendingActionService _approvals;
        private readonly IAuditService _audit;

        public AssignmentsController(
            IAssignmentService service,
            IPermissionService permissions,
            IPendingActionService approvals,
            IAuditService audit)
        {
            _service = service;
            _permissions = permissions;
            _approvals = approvals;
            _audit = audit;
        }

        // GET: /api/assignments
        [HttpGet]
        [RequirePermission("Assignments", "View")]
        public async Task<IActionResult> GetAll() => Ok(await _service.GetAllAsync());

        // GET: /api/assignments/options  = who and what the form can choose from
        [HttpGet("options")]
        [RequirePermission("Assignments", "View")]
        public async Task<IActionResult> GetOptions() => Ok(await _service.GetOptionsAsync());

        // GET: /api/assignments/5
        [HttpGet("{id}")]
        [RequirePermission("Assignments", "View")]
        public async Task<IActionResult> GetById(int id)
        {
            var assignment = await _service.GetByIdAsync(id);
            return assignment is null
                ? NotFound(new { message = "Assignment not found." })
                : Ok(assignment);
        }

        // POST: /api/assignments
        [HttpPost]
        [RequirePermission("Assignments", "Add")]
        public async Task<IActionResult> Create([FromBody] CreateAssignmentDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.CreateAsync(dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            var created = result.Data!;
            await RecordAsync("Created", Summary("Placed", created),
                created.AssignmentID, created.EmployeeName);

            if (transaction is not null) await transaction.CommitAsync();

            return StatusCode(201, result.Data);
        }

        // PUT: /api/assignments/5
        [HttpPut("{id}")]
        [RequirePermission("Assignments", "Edit")]
        public async Task<IActionResult> Update(int id, [FromBody] CreateAssignmentDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.UpdateAsync(id, dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            var updated = result.Data!;
            await RecordAsync("Updated", Summary("Updated the placement of", updated),
                id, updated.EmployeeName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // POST: /api/assignments/5/end
        [HttpPost("{id}/end")]
        [RequirePermission("Assignments", "Edit")]
        public async Task<IActionResult> End(int id)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.EndAsync(id);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            var ended = result.Data!;
            await RecordAsync("Updated",
                $"Ended {ended.EmployeeName}'s placement on {ended.ProjectTitle}",
                id, ended.EmployeeName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // DELETE: /api/assignments/5
        [HttpDelete("{id}")]
        [RequirePermission("Assignments", "Delete")]
        public async Task<IActionResult> Delete(int id)
        {
            var assignment = await _service.GetByIdAsync(id);
            if (assignment is null)
                return NotFound(new { message = "Assignment not found." });

            if (!User.IsAdmin() &&
                await _permissions.RequiresApprovalAsync(User.UserId(), "Assignments", "Delete"))
            {
                var request = await _approvals.CreateAsync(
                    "Assignments", "Delete", id, assignment.EmployeeName,
                    User.UserId(), User.FullName(), User.RoleName());

                if (!request.Success)
                    return StatusCode(request.StatusCode, new { message = request.Error });

                return Accepted(new { message = "Sent for approval.", pendingApproval = true });
            }

            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.DeleteAsync(id);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Deleted", Summary("Removed the placement of", assignment),
                id, assignment.EmployeeName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "Assignment deleted." });
        }

        private static string Summary(string verb, AssignmentDto a) =>
            $"{verb} {a.EmployeeName} on {a.ProjectTitle} as {a.Role}";

        private Task RecordAsync(string action, string summary, int targetId, string targetName) =>
            _audit.RecordAsync(action, "Assignments", summary,
                User.UserId(), User.FullName(), User.RoleName(), targetId, targetName);
    }
}
