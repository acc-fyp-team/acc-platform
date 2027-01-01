using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Orders placed with suppliers for material.
    // Base route: /api/purchaseorders
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class PurchaseOrdersController : ControllerBase
    {
        private readonly IPurchaseOrderService _service;
        private readonly IPermissionService _permissions;
        private readonly IPendingActionService _approvals;
        private readonly IAuditService _audit;

        public PurchaseOrdersController(
            IPurchaseOrderService service,
            IPermissionService permissions,
            IPendingActionService approvals,
            IAuditService audit)
        {
            _service = service;
            _permissions = permissions;
            _approvals = approvals;
            _audit = audit;
        }

        // GET: /api/purchaseorders
        [HttpGet]
        [RequirePermission("PurchaseOrders", "View")]
        public async Task<IActionResult> GetAll() => Ok(await _service.GetAllAsync());

        // GET: /api/purchaseorders/5
        [HttpGet("{id}")]
        [RequirePermission("PurchaseOrders", "View")]
        public async Task<IActionResult> GetById(int id)
        {
            var order = await _service.GetByIdAsync(id);
            return order is null
                ? NotFound(new { message = "Purchase order not found." })
                : Ok(order);
        }

        // POST: /api/purchaseorders
        [HttpPost]
        [RequirePermission("PurchaseOrders", "Add")]
        public async Task<IActionResult> Create([FromBody] CreatePurchaseOrderDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.CreateAsync(dto, User.UserId(), User.FullName());
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            var drafted = result.Data!;
            await RecordAsync("Created", $"Drafted {Describe(drafted)}",
                drafted.PurchaseOrderID, drafted.PONumber);

            if (transaction is not null) await transaction.CommitAsync();

            return StatusCode(201, result.Data);
        }

        // PUT: /api/purchaseorders/5
        [HttpPut("{id}")]
        [RequirePermission("PurchaseOrders", "Edit")]
        public async Task<IActionResult> Update(int id, [FromBody] CreatePurchaseOrderDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.UpdateAsync(id, dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            var edited = result.Data!;
            await RecordAsync("Updated", $"Updated {Describe(edited)}",
                id, edited.PONumber);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // POST: /api/purchaseorders/5/send
        [HttpPost("{id}/send")]
        [RequirePermission("PurchaseOrders", "Edit")]
        public async Task<IActionResult> Send(int id) =>
            await Act(id, () => _service.SendAsync(id),
                data => $"Sent {data.PONumber} to {data.SupplierName}");

        // POST: /api/purchaseorders/5/receive  = the one that moves stock
        [HttpPost("{id}/receive")]
        [RequirePermission("PurchaseOrders", "Receive")]
        public async Task<IActionResult> Receive(int id) =>
            await Act(id, () => _service.ReceiveAsync(id, User.UserId(), User.FullName()),
                data => $"Received {Describe(data)} into stock");

        // POST: /api/purchaseorders/5/cancel
        [HttpPost("{id}/cancel")]
        [RequirePermission("PurchaseOrders", "Edit")]
        public async Task<IActionResult> Cancel(int id) =>
            await Act(id, () => _service.CancelAsync(id),
                data => $"Cancelled {data.PONumber}");

        // DELETE: /api/purchaseorders/5
        [HttpDelete("{id}")]
        [RequirePermission("PurchaseOrders", "Delete")]
        public async Task<IActionResult> Delete(int id)
        {
            var order = await _service.GetByIdAsync(id);
            if (order is null)
                return NotFound(new { message = "Purchase order not found." });

            if (!User.IsAdmin() &&
                await _permissions.RequiresApprovalAsync(User.UserId(), "PurchaseOrders", "Delete"))
            {
                var request = await _approvals.CreateAsync(
                    "PurchaseOrders", "Delete", id, order.PONumber,
                    User.UserId(), User.FullName(), User.RoleName());

                if (!request.Success)
                    return StatusCode(request.StatusCode, new { message = request.Error });

                return Accepted(new { message = "Sent for approval.", pendingApproval = true });
            }

            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.DeleteAsync(id);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Deleted", $"Deleted draft {order.PONumber}", id, order.PONumber);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "Purchase order deleted." });
        }

        // The three state changes differ only in what they do and what they
        // say afterwards, so the wrapping around them is written once.
        private async Task<IActionResult> Act(
            int id,
            Func<Task<PurchaseOrderResult>> run,
            Func<PurchaseOrderDto, string> summary)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await run();
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            var moved = result.Data!;
            await RecordAsync("Updated", summary(moved), id, moved.PONumber);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        private static string Describe(PurchaseOrderDto o) =>
            $"{o.PONumber} for {o.SupplierName}: {o.ItemCount} item(s), Rs. {o.Total:N2}";

        private Task RecordAsync(string action, string summary, int targetId, string targetName) =>
            _audit.RecordAsync(action, "PurchaseOrders", summary,
                User.UserId(), User.FullName(), User.RoleName(), targetId, targetName);
    }
}
