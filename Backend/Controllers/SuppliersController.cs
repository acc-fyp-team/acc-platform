using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Who the company buys material from.
    // Base route: /api/suppliers
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class SuppliersController : ControllerBase
    {
        private readonly ISupplierService _service;
        private readonly IPermissionService _permissions;
        private readonly IPendingActionService _approvals;
        private readonly IAuditService _audit;

        public SuppliersController(
            ISupplierService service,
            IPermissionService permissions,
            IPendingActionService approvals,
            IAuditService audit)
        {
            _service = service;
            _permissions = permissions;
            _approvals = approvals;
            _audit = audit;
        }

        // GET: /api/suppliers
        [HttpGet]
        [RequirePermission("Suppliers", "View")]
        public async Task<IActionResult> GetAll() => Ok(await _service.GetAllAsync());

        // GET: /api/suppliers/5
        [HttpGet("{id}")]
        [RequirePermission("Suppliers", "View")]
        public async Task<IActionResult> GetById(int id)
        {
            var supplier = await _service.GetByIdAsync(id);
            return supplier is null
                ? NotFound(new { message = "Supplier not found." })
                : Ok(supplier);
        }

        // POST: /api/suppliers
        [HttpPost]
        [RequirePermission("Suppliers", "Add")]
        public async Task<IActionResult> Create([FromBody] CreateSupplierDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.CreateAsync(dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Created", $"Added supplier {result.Data!.Name}",
                result.Data.SupplierID, result.Data.Name);

            if (transaction is not null) await transaction.CommitAsync();

            return StatusCode(201, result.Data);
        }

        // PUT: /api/suppliers/5
        [HttpPut("{id}")]
        [RequirePermission("Suppliers", "Edit")]
        public async Task<IActionResult> Update(int id, [FromBody] CreateSupplierDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.UpdateAsync(id, dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated", $"Updated supplier {result.Data!.Name}",
                id, result.Data.Name);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // DELETE: /api/suppliers/5
        [HttpDelete("{id}")]
        [RequirePermission("Suppliers", "Delete")]
        public async Task<IActionResult> Delete(int id)
        {
            var supplier = await _service.GetByIdAsync(id);
            if (supplier is null)
                return NotFound(new { message = "Supplier not found." });

            if (!User.IsAdmin() &&
                await _permissions.RequiresApprovalAsync(User.UserId(), "Suppliers", "Delete"))
            {
                var request = await _approvals.CreateAsync(
                    "Suppliers", "Delete", id, supplier.Name,
                    User.UserId(), User.FullName(), User.RoleName());

                if (!request.Success)
                    return StatusCode(request.StatusCode, new { message = request.Error });

                return Accepted(new { message = "Sent for approval.", pendingApproval = true });
            }

            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.DeleteAsync(id);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Deleted", $"Deleted supplier {supplier.Name}", id, supplier.Name);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "Supplier deleted." });
        }

        private Task RecordAsync(string action, string summary, int targetId, string targetName) =>
            _audit.RecordAsync(action, "Suppliers", summary,
                User.UserId(), User.FullName(), User.RoleName(), targetId, targetName);
    }
}
