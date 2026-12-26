using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Projects and the phases they are built in. Base route: /api/projects
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class ProjectsController : ControllerBase
    {
        private readonly IProjectService _service;
        private readonly IPermissionService _permissions;
        private readonly IPendingActionService _approvals;
        private readonly IAuditService _audit;

        public ProjectsController(
            IProjectService service,
            IPermissionService permissions,
            IPendingActionService approvals,
            IAuditService audit)
        {
            _service = service;
            _permissions = permissions;
            _approvals = approvals;
            _audit = audit;
        }

        // GET: /api/projects
        [HttpGet]
        [RequirePermission("Projects", "View")]
        public async Task<IActionResult> GetAll() => Ok(await _service.GetAllAsync());

        // GET: /api/projects/5
        [HttpGet("{id}")]
        [RequirePermission("Projects", "View")]
        public async Task<IActionResult> GetById(int id)
        {
            var project = await _service.GetByIdAsync(id);
            return project is null
                ? NotFound(new { message = "Project not found." })
                : Ok(project);
        }

        // POST: /api/projects
        [HttpPost]
        [RequirePermission("Projects", "Add")]
        public async Task<IActionResult> Create([FromBody] CreateProjectDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.CreateAsync(dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Created", $"Added project {result.Data!.Title}",
                result.Data.ProjectID, result.Data.Title);

            if (transaction is not null) await transaction.CommitAsync();

            return CreatedAtAction(nameof(GetById), new { id = result.Data.ProjectID }, result.Data);
        }

        // PUT: /api/projects/5
        [HttpPut("{id}")]
        [RequirePermission("Projects", "Edit")]
        public async Task<IActionResult> Update(int id, [FromBody] CreateProjectDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.UpdateAsync(id, dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated", $"Updated project {result.Data!.Title}",
                id, result.Data.Title);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // PUT: /api/projects/5/status  = put a project on hold, finish or cancel it
        [HttpPut("{id}/status")]
        [RequirePermission("Projects", "Edit")]
        public async Task<IActionResult> ChangeStatus(int id, [FromBody] UpdateProjectStatusDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.ChangeStatusAsync(id, dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated",
                $"Set project {result.Data!.Title} to {result.Data.Status}",
                id, result.Data.Title);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // DELETE: /api/projects/5
        // A user whose Delete permission is marked "approval needed" raises a
        // request instead; the project goes only once somebody else agrees.
        [HttpDelete("{id}")]
        [RequirePermission("Projects", "Delete")]
        public async Task<IActionResult> Delete(int id)
        {
            var project = await _service.GetByIdAsync(id);
            if (project is null)
                return NotFound(new { message = "Project not found." });

            if (!User.IsAdmin() &&
                await _permissions.RequiresApprovalAsync(User.UserId(), "Projects", "Delete"))
            {
                var request = await _approvals.CreateAsync(
                    "Projects", "Delete", id, project.Title,
                    User.UserId(), User.FullName(), User.RoleName());

                if (!request.Success)
                    return StatusCode(request.StatusCode, new { message = request.Error });

                return Accepted(new { message = "Sent for approval.", pendingApproval = true });
            }

            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.DeleteAsync(id);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Deleted", $"Deleted project {project.Title}", id, project.Title);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "Project deleted." });
        }

        // --------------------------------------------------------- phases
        // Phases are part of the project, so changing them needs Edit on
        // Projects rather than a permission of their own.

        // POST: /api/projects/5/phases
        [HttpPost("{id}/phases")]
        [RequirePermission("Projects", "Edit")]
        public async Task<IActionResult> AddPhase(int id, [FromBody] CreatePhaseDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.AddPhaseAsync(id, dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated",
                $"Added phase {result.Phase!.Name} to project {result.Project!.Title}",
                id, result.Project.Title);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Project);
        }

        // PUT: /api/projects/phases/9
        [HttpPut("phases/{phaseId}")]
        [RequirePermission("Projects", "Edit")]
        public async Task<IActionResult> UpdatePhase(int phaseId, [FromBody] UpdatePhaseDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.UpdatePhaseAsync(phaseId, dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated",
                $"Phase {result.Phase!.Name} on {result.Project!.Title} is "
                + $"{result.Phase.Status.ToLower()} at {result.Phase.Progress}%",
                result.Project.ProjectID, result.Project.Title);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Project);
        }

        // DELETE: /api/projects/phases/9
        [HttpDelete("phases/{phaseId}")]
        [RequirePermission("Projects", "Edit")]
        public async Task<IActionResult> DeletePhase(int phaseId)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.DeletePhaseAsync(phaseId);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated",
                $"Removed a phase from project {result.Project!.Title}",
                result.Project.ProjectID, result.Project.Title);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Project);
        }

        // PUT: /api/projects/5/phases/reorder
        [HttpPut("{id}/phases/reorder")]
        [RequirePermission("Projects", "Edit")]
        public async Task<IActionResult> ReorderPhases(int id, [FromBody] ReorderPhasesDto dto)
        {
            // Not recorded: reordering changes how the phases are listed, not
            // what any of them says, and recording every drag would bury the
            // entries that matter.
            var result = await _service.ReorderPhasesAsync(id, dto);

            return result.Success
                ? Ok(result.Data)
                : StatusCode(result.StatusCode, new { message = result.Error });
        }

        // Every line this controller writes names the signed-in user and the
        // Projects module, so only what differs is passed in.
        private Task RecordAsync(string action, string summary, int targetId, string targetName) =>
            _audit.RecordAsync(action, "Projects", summary,
                User.UserId(), User.FullName(), User.RoleName(), targetId, targetName);
    }
}
