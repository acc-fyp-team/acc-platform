using Backend.Auth;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // The audit trail. Base route: /api/audit
    //
    // Read only, on purpose. There is no endpoint here that creates, changes or
    // removes a line: lines are written by the operations being recorded, and
    // nothing is allowed to take one back. Admin only, because the trail covers
    // everybody's actions across every module.
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    [AdminOnly]
    public class AuditController : ControllerBase
    {
        // A screenful at a time. The trail grows without limit, so a request
        // never returns all of it by accident.
        private const int DefaultLimit = 100;
        private const int MaxLimit = 500;

        private readonly IAuditService _service;

        public AuditController(IAuditService service)
        {
            _service = service;
        }

        // GET: /api/audit?module=Clients&action=Deleted&from=2026-12-01&to=2026-12-24&limit=100
        [HttpGet]
        public async Task<IActionResult> Search(
            [FromQuery] string? module,
            [FromQuery] string? action,
            [FromQuery] DateTime? from,
            [FromQuery] DateTime? to,
            [FromQuery] int? limit)
        {
            // "to" is a day, and the whole of that day should count, so the
            // search runs up to the start of the next one.
            DateTime? until = to.HasValue
                ? DateTime.SpecifyKind(to.Value.Date.AddDays(1), DateTimeKind.Utc)
                : null;

            DateTime? since = from.HasValue
                ? DateTime.SpecifyKind(from.Value.Date, DateTimeKind.Utc)
                : null;

            var take = Math.Clamp(limit ?? DefaultLimit, 1, MaxLimit);

            return Ok(await _service.SearchAsync(module, action, since, until, take));
        }

        // GET: /api/audit/verify
        // Recomputes every hash and reports whether the chain is intact.
        [HttpGet("verify")]
        public async Task<IActionResult> Verify() => Ok(await _service.VerifyAsync());
    }
}
