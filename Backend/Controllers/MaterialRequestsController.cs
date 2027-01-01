using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Material asked for from the field, and the answer to it.
    // Base route: /api/materialrequests
    //
    // Raising a request is a Field action and reviewing one is a
    // MaterialRequests action, on purpose: the engineer who asks for material
    // is not the person who can approve it.
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class MaterialRequestsController : ControllerBase
    {
        private readonly IMaterialRequestService _service;
        private readonly IAuditService _audit;

        public MaterialRequestsController(IMaterialRequestService service, IAuditService audit)
        {
            _service = service;
            _audit = audit;
        }

        // GET: /api/materialrequests
        [HttpGet]
        [RequirePermission("MaterialRequests", "View")]
        public async Task<IActionResult> GetAll() => Ok(await _service.GetAllAsync());

        // POST: /api/materialrequests  = raise a request from the field
        [HttpPost]
        [RequirePermission("Field", "Manage")]
        public async Task<IActionResult> Create([FromBody] CreateMaterialRequestDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.CreateAsync(dto, User.UserId(), User.FullName());
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            var raised = result.Data!;
            await RecordAsync("Created",
                $"Requested {Amount(raised)} for {raised.ProjectTitle}",
                raised.RequestID, raised.MaterialName);

            if (transaction is not null) await transaction.CommitAsync();

            return StatusCode(201, result.Data);
        }

        // POST: /api/materialrequests/5/approve  = approve it and issue the stock
        [HttpPost("{id}/approve")]
        [RequirePermission("MaterialRequests", "Manage")]
        public async Task<IActionResult> Approve(int id)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.ApproveAsync(id, User.UserId(), User.FullName());
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            var approved = result.Data!;
            await RecordAsync("Updated",
                $"Approved and issued {Amount(approved)} for {approved.ProjectTitle}",
                id, approved.MaterialName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // POST: /api/materialrequests/5/reject
        [HttpPost("{id}/reject")]
        [RequirePermission("MaterialRequests", "Manage")]
        public async Task<IActionResult> Reject(int id, [FromBody] RejectRequestDto dto)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.RejectAsync(id, dto, User.UserId(), User.FullName());
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            var rejected = result.Data!;
            await RecordAsync("Updated",
                $"Rejected the request for {Amount(rejected)}",
                id, rejected.MaterialName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        private static string Amount(MaterialRequestDto r) =>
            $"{r.Quantity:0.##} {r.Unit} of {r.MaterialName}";

        // Every line this controller writes names the signed-in user and the
        // Material Requests module, so only what differs is passed in.
        private Task RecordAsync(string action, string summary, int targetId, string targetName) =>
            _audit.RecordAsync(action, "MaterialRequests", summary,
                User.UserId(), User.FullName(), User.RoleName(), targetId, targetName);
    }
}
