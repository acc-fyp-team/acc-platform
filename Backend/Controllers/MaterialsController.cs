using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Materials and their stock. Base route: /api/materials
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class MaterialsController : ControllerBase
    {
        private readonly IMaterialService _service;
        private readonly IPermissionService _permissions;
        private readonly IPendingActionService _approvals;
        private readonly IAuditService _audit;

        public MaterialsController(
            IMaterialService service,
            IPermissionService permissions,
            IPendingActionService approvals,
            IAuditService audit)
        {
            _service = service;
            _permissions = permissions;
            _approvals = approvals;
            _audit = audit;
        }

        // GET: /api/materials
        [HttpGet]
        [RequirePermission("Materials", "View")]
        public async Task<IActionResult> GetAll() => Ok(await _service.GetAllAsync());

        // GET: /api/materials/5
        [HttpGet("{id}")]
        [RequirePermission("Materials", "View")]
        public async Task<IActionResult> GetById(int id)
        {
            var material = await _service.GetByIdAsync(id);
            return material is null
                ? NotFound(new { message = "Material not found." })
                : Ok(material);
        }

        // GET: /api/materials/5/history  = every movement, newest first
        [HttpGet("{id}/history")]
        [RequirePermission("Materials", "View")]
        public async Task<IActionResult> GetHistory(int id) =>
            Ok(await _service.GetHistoryAsync(id));

        // GET: /api/materials/targets  = the projects stock can go to, with phases
        [HttpGet("targets")]
        [RequirePermission("Materials", "Manage")]
        public async Task<IActionResult> GetTargets() =>
            Ok(await _service.GetStockTargetsAsync());

        // POST: /api/materials
        [HttpPost]
        [RequirePermission("Materials", "Add")]
        public async Task<IActionResult> Create([FromBody] CreateMaterialDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.CreateAsync(dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Created", $"Added material {result.Data!.Name}",
                result.Data.MaterialID, result.Data.Name);

            if (transaction is not null) await transaction.CommitAsync();

            return CreatedAtAction(nameof(GetById), new { id = result.Data.MaterialID }, result.Data);
        }

        // PUT: /api/materials/5
        [HttpPut("{id}")]
        [RequirePermission("Materials", "Edit")]
        public async Task<IActionResult> Update(int id, [FromBody] CreateMaterialDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.UpdateAsync(id, dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated", $"Updated material {result.Data!.Name}",
                id, result.Data.Name);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // POST: /api/materials/5/restock  = stock coming in
        [HttpPost("{id}/restock")]
        [RequirePermission("Materials", "Manage")]
        public async Task<IActionResult> Restock(int id, [FromBody] RestockDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.RestockAsync(id, dto, User.UserId(), User.FullName());
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated",
                $"Took in {dto.Quantity} {result.Data!.Unit} of {result.Data.Name}",
                id, result.Data.Name);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // POST: /api/materials/5/issue  = stock going out to a project
        [HttpPost("{id}/issue")]
        [RequirePermission("Materials", "Manage")]
        public async Task<IActionResult> IssueStock(int id, [FromBody] IssueDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.IssueAsync(id, dto, User.UserId(), User.FullName());
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated",
                $"Issued {dto.Quantity} {result.Data!.Unit} of {result.Data.Name} to a project",
                id, result.Data.Name);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // POST: /api/materials/transactions/9/cancel
        [HttpPost("transactions/{transactionId}/cancel")]
        [RequirePermission("Materials", "Manage")]
        public async Task<IActionResult> CancelTransaction(int transactionId)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.CancelTransactionAsync(transactionId);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated",
                $"Cancelled a stock movement for {result.Data!.Name}",
                result.Data.MaterialID, result.Data.Name);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // DELETE: /api/materials/5
        [HttpDelete("{id}")]
        [RequirePermission("Materials", "Delete")]
        public async Task<IActionResult> Delete(int id)
        {
            var material = await _service.GetByIdAsync(id);
            if (material is null)
                return NotFound(new { message = "Material not found." });

            if (!User.IsAdmin() &&
                await _permissions.RequiresApprovalAsync(User.UserId(), "Materials", "Delete"))
            {
                var request = await _approvals.CreateAsync(
                    "Materials", "Delete", id, material.Name,
                    User.UserId(), User.FullName(), User.RoleName());

                if (!request.Success)
                    return StatusCode(request.StatusCode, new { message = request.Error });

                return Accepted(new { message = "Sent for approval.", pendingApproval = true });
            }

            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.DeleteAsync(id);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Deleted", $"Deleted material {material.Name}", id, material.Name);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "Material deleted." });
        }

        // Every line this controller writes names the signed-in user and the
        // Materials module, so only what differs is passed in.
        private Task RecordAsync(string action, string summary, int targetId, string targetName) =>
            _audit.RecordAsync(action, "Materials", summary,
                User.UserId(), User.FullName(), User.RoleName(), targetId, targetName);
    }
}
