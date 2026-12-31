using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Approval requests waiting on a second person. Base route: /api/approvals
    // Requests are never created from here: each module's own delete endpoint
    // raises one, because that is where the record and its name are read.
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class ApprovalsController : ControllerBase
    {
        private readonly IPendingActionService _service;

        public ApprovalsController(IPendingActionService service)
        {
            _service = service;
        }

        // GET: /api/approvals
        [HttpGet]
        [RequirePermission("Approvals", "View")]
        public async Task<IActionResult> GetAll() => Ok(await _service.GetAllAsync());

        // GET: /api/approvals/count  = how many are still waiting
        [HttpGet("count")]
        [RequirePermission("Approvals", "View")]
        public async Task<IActionResult> GetCount() =>
            Ok(new { count = await _service.GetPendingCountAsync() });

        // PUT: /api/approvals/5/resolve  = approve or reject
        [HttpPut("{id}/resolve")]
        [RequirePermission("Approvals", "Manage")]
        public async Task<IActionResult> Resolve(int id, [FromBody] ResolvePendingActionDto dto)
        {
            var result = await _service.ResolveAsync(
                id, dto, User.UserId(), User.FullName(), User.RoleName());
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            return Ok(new { message = $"Request {dto.Status.ToLower()}." });
        }

        // DELETE: /api/approvals/5  = clear one request from the list
        [HttpDelete("{id}")]
        [RequirePermission("Approvals", "Delete")]
        public async Task<IActionResult> Delete(int id)
        {
            var deleted = await _service.DeleteAsync(id);
            if (!deleted)
                return NotFound(new { message = "Request not found." });

            return Ok(new { message = "Request deleted." });
        }

        // DELETE: /api/approvals  = clear the whole list
        [HttpDelete]
        [RequirePermission("Approvals", "Delete")]
        public async Task<IActionResult> DeleteAll()
        {
            var (removed, _) = await _service.DeleteAllAsync(
                User.UserId(), User.FullName(), User.RoleName());

            if (removed == 0)
                return Ok(new { message = "There was nothing to delete." });

            return Ok(new { message = $"{removed} request(s) deleted." });
        }
    }
}
