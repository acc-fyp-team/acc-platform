using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Clients. Base route: /api/clients
    // [Authorize] = a valid token is required.
    // [RequirePermission] = that token's user must also be allowed this action.
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class ClientsController : ControllerBase
    {
        private readonly IClientService _service;
        private readonly IPermissionService _permissions;
        private readonly IPendingActionService _approvals;
        private readonly IAuditService _audit;

        public ClientsController(
            IClientService service,
            IPermissionService permissions,
            IPendingActionService approvals,
            IAuditService audit)
        {
            _service = service;
            _permissions = permissions;
            _approvals = approvals;
            _audit = audit;
        }

        // GET: /api/clients?search=ali&status=Active
        [HttpGet]
        [RequirePermission("Clients", "View")]
        public async Task<IActionResult> GetAll([FromQuery] string? search, [FromQuery] string? status) =>
            Ok(await _service.GetAllAsync(search, status));

        // GET: /api/clients/5
        [HttpGet("{id}")]
        [RequirePermission("Clients", "View")]
        public async Task<IActionResult> GetById(int id)
        {
            var client = await _service.GetByIdAsync(id);
            if (client is null)
                return NotFound(new { message = "Client not found." });

            return Ok(client);
        }

        // POST: /api/clients
        [HttpPost]
        [RequirePermission("Clients", "Add")]
        public async Task<IActionResult> Create([FromBody] ClientDto dto)
        {
            // The change and its audit line share one transaction, so the
            // record cannot be written without the trail saying who did it.
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.CreateAsync(dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Created", $"Added client {result.Data!.FullName}",
                result.Data.ClientID, result.Data.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return CreatedAtAction(nameof(GetById), new { id = result.Data.ClientID }, result.Data);
        }

        // PUT: /api/clients/5
        [HttpPut("{id}")]
        [RequirePermission("Clients", "Edit")]
        public async Task<IActionResult> Update(int id, [FromBody] ClientDto dto)
        {
            // The change and its audit line share one transaction, so the
            // record cannot be written without the trail saying who did it.
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.UpdateAsync(id, dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated", $"Updated client {result.Data!.FullName}",
                result.Data.ClientID, result.Data.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // DELETE: /api/clients/5
        // A user whose Delete permission is marked "approval needed" does not
        // remove the client here. A request is raised instead, and the client is
        // only removed once somebody else approves it.
        [HttpDelete("{id}")]
        [RequirePermission("Clients", "Delete")]
        public async Task<IActionResult> Delete(int id)
        {
            // Read it first: the request needs the client's name, and a missing
            // client should say so rather than sit in the approvals list.
            var client = await _service.GetByIdAsync(id);
            if (client is null)
                return NotFound(new { message = "Client not found." });

            if (!User.IsAdmin() &&
                await _permissions.RequiresApprovalAsync(User.UserId(), "Clients", "Delete"))
            {
                var request = await _approvals.CreateAsync(
                    "Clients", "Delete", id, client.FullName,
                    User.UserId(), User.FullName(), User.RoleName());

                if (!request.Success)
                    return StatusCode(request.StatusCode, new { message = request.Error });

                return Accepted(new { message = "Sent for approval.", pendingApproval = true });
            }

            // The change and its audit line share one transaction, so the
            // record cannot be written without the trail saying who did it.
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.DeleteAsync(id);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Deleted", $"Deleted client {client.FullName}", id, client.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "Client deleted." });
        }

        // Every line this controller writes names the signed-in user and
        // the Clients module, so only what differs is passed in.
        private Task RecordAsync(string action, string summary, int targetId, string targetName) =>
            _audit.RecordAsync(action, "Clients", summary,
                User.UserId(), User.FullName(), User.RoleName(), targetId, targetName);

    }
}
