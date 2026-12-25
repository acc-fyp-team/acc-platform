using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    // Employees. Base route: /api/employees
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class EmployeesController : ControllerBase
    {
        private readonly IEmployeeService _service;
        private readonly IPermissionService _permissions;
        private readonly IPendingActionService _approvals;
        private readonly IAuditService _audit;

        public EmployeesController(
            IEmployeeService service,
            IPermissionService permissions,
            IPendingActionService approvals,
            IAuditService audit)
        {
            _service = service;
            _permissions = permissions;
            _approvals = approvals;
            _audit = audit;
        }

        // GET: /api/employees?search=mason&status=Active
        [HttpGet]
        [RequirePermission("Employees", "View")]
        public async Task<IActionResult> GetAll([FromQuery] string? search, [FromQuery] string? status) =>
            Ok(await _service.GetAllAsync(search, status));

        // GET: /api/employees/5
        [HttpGet("{id}")]
        [RequirePermission("Employees", "View")]
        public async Task<IActionResult> GetById(int id)
        {
            var employee = await _service.GetByIdAsync(id);
            if (employee is null)
                return NotFound(new { message = "Employee not found." });

            return Ok(employee);
        }

        // POST: /api/employees
        [HttpPost]
        [RequirePermission("Employees", "Add")]
        public async Task<IActionResult> Create([FromBody] CreateEmployeeDto dto)
        {
            // The change and its audit line share one transaction, so the
            // record cannot be written without the trail saying who did it.
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.CreateAsync(dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Created", $"Added employee {result.Data!.FullName}",
                result.Data.EmployeeID, result.Data.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return CreatedAtAction(nameof(GetById), new { id = result.Data.EmployeeID }, result.Data);
        }

        // PUT: /api/employees/5
        [HttpPut("{id}")]
        [RequirePermission("Employees", "Edit")]
        public async Task<IActionResult> Update(int id, [FromBody] CreateEmployeeDto dto)
        {
            // The change and its audit line share one transaction, so the
            // record cannot be written without the trail saying who did it.
            await using var transaction = await _audit.BeginIfNeededAsync();

            var result = await _service.UpdateAsync(id, dto);
            if (!result.Success)
                return StatusCode(result.StatusCode, new { message = result.Error });

            await RecordAsync("Updated", $"Updated employee {result.Data!.FullName}",
                result.Data.EmployeeID, result.Data.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(result.Data);
        }

        // DELETE: /api/employees/5
        // A user whose Delete permission is marked "approval needed" does not
        // remove the employee here. A request is raised instead, and the employee
        // is only removed once somebody else approves it.
        [HttpDelete("{id}")]
        [RequirePermission("Employees", "Delete")]
        public async Task<IActionResult> Delete(int id)
        {
            // Read it first: the request needs the employee's name, and a missing
            // employee should say so rather than sit in the approvals list.
            var employee = await _service.GetByIdAsync(id);
            if (employee is null)
                return NotFound(new { message = "Employee not found." });

            if (!User.IsAdmin() &&
                await _permissions.RequiresApprovalAsync(User.UserId(), "Employees", "Delete"))
            {
                var request = await _approvals.CreateAsync(
                    "Employees", "Delete", id, employee.FullName,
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

            await RecordAsync("Deleted", $"Deleted employee {employee.FullName}", id, employee.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return Ok(new { message = "Employee deleted." });
        }

        // Every line this controller writes names the signed-in user and
        // the Employees module, so only what differs is passed in.
        private Task RecordAsync(string action, string summary, int targetId, string targetName) =>
            _audit.RecordAsync(action, "Employees", summary,
                User.UserId(), User.FullName(), User.RoleName(), targetId, targetName);

    }
}
