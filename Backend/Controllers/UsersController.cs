using System.Security.Claims;
using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Users. Base route: /api/users
    //
    // [AdminOnly] rather than [RequirePermission]: managing accounts is not a
    // module a user can be granted piece by piece. Either someone administers
    // the system or they do not.
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    [AdminOnly]
    public class UsersController : ControllerBase
    {
        private readonly IUserService _service;
        private readonly IAuditService _audit;

        public UsersController(IUserService service, IAuditService audit)
        {
            _service = service;
            _audit = audit;
        }

        // Reads the signed-in user's ID out of their token, so the service can stop
        // an administrator deleting or deactivating their own account.
        private int CurrentUserId =>
            int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        // GET: /api/users
        [HttpGet]
        public async Task<IActionResult> GetAll() => Ok(await _service.GetAllAsync());

        // GET: /api/users/5
        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var user = await _service.GetByIdAsync(id);
            if (user is null)
                return NotFound(new { message = "User not found." });

            return Ok(user);
        }

        // POST: /api/users
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateUserDto dto)
        {
            // The change and its audit line share one transaction, so the
            // record cannot be written without the trail saying who did it.
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.CreateAsync(dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Created", $"Added user {result.Data!.Username} ({result.Data.Role})",
                result.Data.UserID, result.Data.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return CreatedAtAction(nameof(GetById), new { id = result.Data.UserID }, result.Data);
        }

        // PUT: /api/users/5
        [HttpPut("{id}")]
        public async Task<IActionResult> Update(int id, [FromBody] UpdateUserDto dto)
        {
            // The change and its audit line share one transaction, so the
            // record cannot be written without the trail saying who did it.
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.UpdateAsync(id, dto, CurrentUserId);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated", $"Updated user {result.Data!.Username}",
                result.Data.UserID, result.Data.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // DELETE: /api/users/5
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            // Read it first: once the account is gone there is no name left to
            // put in the audit line.
            var target = await _service.GetByIdAsync(id);
            if (target is null)
                return NotFound(new { message = "User not found." });

            // The change and its audit line share one transaction, so the
            // record cannot be written without the trail saying who did it.
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.DeleteAsync(id, CurrentUserId);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Deleted", $"Deleted user {target.Username}", id, target.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "User deleted." });
        }

        // POST: /api/users/5/reset-password
        // The new password is made here and shown to the admin once, to pass on
        // however they like. Nothing keeps it in readable form, so it cannot be
        // looked up later - only reset again.
        [HttpPost("{id}/reset-password")]
        public async Task<IActionResult> ResetPassword(int id)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.ResetPasswordAsync(id);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            // The password itself is never written to the trail, only the fact
            // that it was changed and by whom.
            await RecordAsync("PasswordReset", $"Reset the password for {result.User!.Username}",
                id, result.User.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "Password reset.", temporaryPassword = result.TemporaryPassword });
        }

        // POST: /api/users/5/unlock  = let a locked account try again now
        [HttpPost("{id}/unlock")]
        public async Task<IActionResult> Unlock(int id)
        {
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.UnlockAsync(id);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Unlocked", $"Unlocked {result.Data!.Username}",
                id, result.Data.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "Account unlocked." });
        }

        // Every line this controller writes names the signed-in admin and the
        // Users module, so only what differs is passed in.
        private Task RecordAsync(string action, string summary, int targetId, string targetName) =>
            _audit.RecordAsync(action, "Users", summary,
                User.UserId(), User.FullName(), User.RoleName(), targetId, targetName);

    }
}
