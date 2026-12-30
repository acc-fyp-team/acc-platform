using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: the rules about placing people on projects live here.
    public class AssignmentService : IAssignmentService
    {
        private const string Active = "Active";
        private const string Completed = "Completed";

        private static readonly string[] WageTypes = ["Daily", "Monthly", "Contract"];
        private static readonly string[] Statuses = [Active, Completed];

        // A wage above this is a typing mistake, not a wage.
        private const decimal MaxWage = 100_000_000m;

        private readonly IAssignmentRepository _assignments;
        private readonly IEmployeeRepository _employees;
        private readonly IProjectRepository _projects;
        private readonly IAttendanceRepository _attendance;

        public AssignmentService(
            IAssignmentRepository assignments,
            IEmployeeRepository employees,
            IProjectRepository projects,
            IAttendanceRepository attendance)
        {
            _assignments = assignments;
            _employees = employees;
            _projects = projects;
            _attendance = attendance;
        }

        public async Task<List<AssignmentDto>> GetAllAsync() =>
            (await _assignments.GetAllAsync()).Select(ToDto).ToList();

        public async Task<AssignmentDto?> GetByIdAsync(int id)
        {
            var assignment = await _assignments.GetByIdAsync(id);
            return assignment is null ? null : ToDto(assignment);
        }

        // Who and what the form can choose from: people still employed, and
        // projects still open.
        public async Task<AssignmentOptionsDto> GetOptionsAsync()
        {
            var employees = await _employees.GetAllAsync(null, Active);
            var projects = await _projects.GetAllAsync();

            return new AssignmentOptionsDto
            {
                Employees = employees
                    .OrderBy(e => e.FullName)
                    .Select(e => new AssignmentPersonDto
                    {
                        EmployeeID = e.EmployeeID,
                        FullName = e.FullName,
                        Designation = e.Designation
                    })
                    .ToList(),
                Projects = projects
                    .Where(p => p.Status != Completed && p.Status != "Cancelled")
                    .OrderBy(p => p.Title)
                    .Select(p => new AssignmentProjectDto
                    {
                        ProjectID = p.ProjectID,
                        Title = p.Title
                    })
                    .ToList()
            };
        }

        public async Task<AssignmentResult> CreateAsync(CreateAssignmentDto dto)
        {
            var (clean, error) = await ValidateAsync(dto, null);
            if (error is not null)
                return new AssignmentResult(false, 400, error, null);

            var assignment = new Assignment
            {
                EmployeeID = dto.EmployeeID,
                ProjectID = dto.ProjectID,
                Role = clean.Role,
                WageType = clean.WageType,
                WageAmount = clean.Wage,
                StartDate = clean.Start,
                EndDate = clean.End,
                Status = clean.Status,
                Notes = Clean(dto.Notes),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            await _assignments.AddAsync(assignment);
            await _assignments.SaveAsync();

            // Read it back so the name and title come from the database rather
            // than being stitched together here.
            return new AssignmentResult(true, 201, null, await GetByIdAsync(assignment.AssignmentID));
        }

        public async Task<AssignmentResult> UpdateAsync(int id, CreateAssignmentDto dto)
        {
            var assignment = await _assignments.GetByIdAsync(id);
            if (assignment is null)
                return new AssignmentResult(false, 404, "Assignment not found.", null);

            var (clean, error) = await ValidateAsync(dto, assignment);
            if (error is not null)
                return new AssignmentResult(false, 400, error, null);

            assignment.EmployeeID = dto.EmployeeID;
            assignment.ProjectID = dto.ProjectID;
            assignment.Role = clean.Role;
            assignment.WageType = clean.WageType;
            assignment.WageAmount = clean.Wage;
            assignment.StartDate = clean.Start;
            assignment.EndDate = clean.End;
            assignment.Status = clean.Status;
            assignment.Notes = Clean(dto.Notes);
            assignment.UpdatedAt = DateTime.UtcNow;

            await _assignments.SaveAsync();

            return new AssignmentResult(true, 200, null, await GetByIdAsync(id));
        }

        // Ending a placement is the ordinary way to close one. Deleting is for a
        // mistake; ending is for work that finished.
        public async Task<AssignmentResult> EndAsync(int id)
        {
            var assignment = await _assignments.GetByIdAsync(id);
            if (assignment is null)
                return new AssignmentResult(false, 404, "Assignment not found.", null);

            if (assignment.Status == Completed)
                return new AssignmentResult(false, 400, "This assignment has already ended.", null);

            var today = DateOnly.FromDateTime(DateTime.UtcNow);

            assignment.Status = Completed;
            // A placement that has not started yet ends on the day it would
            // have begun, so it never ends before it starts.
            assignment.EndDate = assignment.StartDate > today ? assignment.StartDate : today;
            assignment.UpdatedAt = DateTime.UtcNow;

            await _assignments.SaveAsync();

            return new AssignmentResult(true, 200, null, await GetByIdAsync(id));
        }

        public async Task<AssignmentResult> DeleteAsync(int id)
        {
            var assignment = await _assignments.GetByIdAsync(id);
            if (assignment is null)
                return new AssignmentResult(false, 404, "Assignment not found.", null);

            // Once a day has been marked against a placement, the placement is
            // part of the record. Deleting it would take that attendance with
            // it, so it is ended instead.
            if (await _attendance.ExistsForAssignmentAsync(id))
                return new AssignmentResult(false, 400,
                    "This assignment has attendance recorded against it, so it cannot be " +
                    "deleted. End it instead.", null);

            _assignments.Remove(assignment);
            await _assignments.SaveAsync();

            return new AssignmentResult(true, 200, null, null);
        }

        // ----------------------------------------------------------- helpers

        // The checked and tidied values, so the callers above never re-derive
        // them and cannot disagree with what was validated.
        private readonly record struct Checked(
            string Role, string WageType, decimal Wage,
            DateOnly Start, DateOnly? End, string Status);

        private async Task<(Checked, string?)> ValidateAsync(
            CreateAssignmentDto dto, Assignment? existing)
        {
            var wageType = WageTypes.FirstOrDefault(w =>
                w.Equals(dto.WageType, StringComparison.OrdinalIgnoreCase));
            var status = Statuses.FirstOrDefault(s =>
                s.Equals(dto.Status, StringComparison.OrdinalIgnoreCase));

            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            var blank = new Checked(string.Empty, "Daily", 0, today, null, Active);

            if (wageType is null)
                return (blank, "Choose a wage type: Daily, Monthly or Contract.");

            if (status is null)
                return (blank, "Choose a status: Active or Completed.");

            var wage = decimal.Round(dto.WageAmount, 2);
            if (wage <= 0)
                return (blank, "Enter a wage greater than zero.");
            if (wage > MaxWage)
                return (blank, "The wage looks wrong. Enter a smaller amount.");

            var start = dto.StartDate;
            if (start.Year < 2000 || start > today.AddYears(5))
                return (blank, "Enter a valid start date.");

            var end = dto.EndDate;
            if (end is not null && end < start)
                return (blank, "The end date cannot be before the start date.");

            // An open placement cannot already be over.
            if (status == Active && end is not null && end < today)
                return (blank,
                    "An active assignment cannot have an end date in the past. " +
                    "Clear the end date, move it forward, or mark the assignment Completed.");

            // Marked completed with no date, it ended today, or on its start
            // date if that is still ahead.
            if (status == Completed && end is null)
                end = start > today ? start : today;

            var employee = await _employees.GetByIdAsync(dto.EmployeeID);
            if (employee is null)
                return (blank, "Choose an employee.");

            var project = await _projects.GetByIdAsync(dto.ProjectID);
            if (project is null)
                return (blank, "Choose a project.");

            // Reopening a closed placement counts as a new one, so a finished
            // project or a former employee cannot come back in through Edit.
            var reopening = existing is not null &&
                ((existing.Status != Active && status == Active) ||
                 (existing.EndDate is not null && (end is null || end > existing.EndDate)));

            var employeeChanged = existing is null || existing.EmployeeID != dto.EmployeeID;
            var projectChanged = existing is null || existing.ProjectID != dto.ProjectID;

            if ((employeeChanged || reopening) && employee.Status != Active)
                return (blank, $"{employee.FullName} is inactive. Set the employee Active first.");

            if ((projectChanged || reopening) &&
                (project.Status == Completed || project.Status == "Cancelled"))
                return (blank,
                    $"{project.Title} is {project.Status.ToLower()}, " +
                    "so it cannot take new or reopened assignments.");

            // The same person cannot be placed twice on the same project for
            // the same days, or their attendance would be ambiguous.
            var others = (await _assignments.GetByProjectAsync(dto.ProjectID))
                .Where(a => a.EmployeeID == dto.EmployeeID &&
                            a.AssignmentID != existing?.AssignmentID);

            if (others.Any(a => start <= (a.EndDate ?? DateOnly.MaxValue) &&
                                a.StartDate <= (end ?? DateOnly.MaxValue)))
                return (blank,
                    $"{employee.FullName} already has an assignment on {project.Title} " +
                    "for these dates. Edit that one instead.");

            // The role is a copy of the designation at the time of placing, and
            // the form may send its own wording.
            var role = string.IsNullOrWhiteSpace(dto.Role)
                ? employee.Designation
                : dto.Role.Trim();

            return (new Checked(role, wageType, wage, start, end, status), null);
        }

        private static string? Clean(string? text) =>
            string.IsNullOrWhiteSpace(text) ? null : text.Trim();

        private static AssignmentDto ToDto(Assignment a) => new()
        {
            AssignmentID = a.AssignmentID,
            EmployeeID = a.EmployeeID,
            EmployeeName = a.Employee?.FullName ?? string.Empty,
            ProjectID = a.ProjectID,
            ProjectTitle = a.Project?.Title ?? string.Empty,
            Role = a.Role,
            WageType = a.WageType,
            WageAmount = a.WageAmount,
            StartDate = a.StartDate,
            EndDate = a.EndDate,
            Status = a.Status,
            Notes = a.Notes,
            CreatedAt = a.CreatedAt
        };
    }
}
