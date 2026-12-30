using Backend.Auth;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // What a site engineer sees and does on their own site.
    // Base route: /api/field
    //
    // Nothing here takes a user id from the request. It is read from the token
    // every time, so asking for somebody else's site is not something the
    // request can express.
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class FieldController : ControllerBase
    {
        private readonly IFieldService _service;

        public FieldController(IFieldService service)
        {
            _service = service;
        }

        // GET: /api/field/my-site
        [HttpGet("my-site")]
        [RequirePermission("Field", "View")]
        public async Task<IActionResult> MySite() =>
            Ok(await _service.GetMySiteAsync(User.UserId()));

        // GET: /api/field/site-info/5
        [HttpGet("site-info/{projectId}")]
        [RequirePermission("Field", "View")]
        public async Task<IActionResult> SiteInfo(int projectId)
        {
            var info = await _service.GetSiteInfoAsync(User.UserId(), projectId);

            // A site that is not theirs answers the same as one that does not
            // exist. Telling them apart would say which projects are out there.
            return info is null
                ? NotFound(new { message = "Site not found." })
                : Ok(info);
        }
    }
}
