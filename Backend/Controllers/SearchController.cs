using Backend.Auth;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Search across the whole portal.
    // Base route: /api/search
    //
    // There is deliberately no permission attribute on this endpoint. Anyone
    // signed in may search; what the search reaches is decided per module
    // inside the service, from their own View permissions.
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class SearchController : ControllerBase
    {
        private readonly ISearchService _service;

        public SearchController(ISearchService service)
        {
            _service = service;
        }

        // GET: /api/search?q=cement
        [HttpGet]
        public async Task<IActionResult> Search([FromQuery] string? q) =>
            Ok(await _service.SearchAsync(q, User.UserId(), User.IsAdmin()));
    }
}
