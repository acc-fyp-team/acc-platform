using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: the site engineer's own view of the portal.
    //
    // Every method here takes the caller's user id and reaches only the sites
    // that person is placed on. The scoping is done on the server, not by
    // hiding things on the screen, and it all goes through one method, so
    // there is a single place to be right about it.
    public class FieldService : IFieldService
    {
        private readonly IUserRepository _users;
        private readonly IEmployeeRepository _employees;
        private readonly IAssignmentRepository _assignments;
        private readonly IProjectService _projects;
        private readonly IAttendanceService _attendance;
        private readonly IMaterialRequestService _requests;
        private readonly IMaterialService _materials;

        public FieldService(
            IUserRepository users,
            IEmployeeRepository employees,
            IAssignmentRepository assignments,
            IProjectService projects,
            IAttendanceService attendance,
            IMaterialRequestService requests,
            IMaterialService materials)
        {
            _users = users;
            _employees = employees;
            _assignments = assignments;
            _projects = projects;
            _attendance = attendance;
            _requests = requests;
            _materials = materials;
        }

        // The sites this person may work on: the ones their linked employee is
        // placed on today. A placement that has ended gives no access to the
        // old site, which is the point of checking the date and not just the
        // existence of a placement.
        public async Task<List<int>> GetMyProjectIdsAsync(int userId)
        {
            var user = await _users.GetByIdAsync(userId);
            if (user?.EmployeeID is not { } employeeId) return [];

            var today = DateOnly.FromDateTime(DateTime.UtcNow);

            return (await _assignments.GetByEmployeeAsync(employeeId))
                .Where(a => IsCurrent(a, today))
                .Select(a => a.ProjectID)
                .Distinct()
                .ToList();
        }

        public async Task<bool> OwnsProjectAsync(int userId, int projectId) =>
            (await GetMyProjectIdsAsync(userId)).Contains(projectId);

        public async Task<FieldSiteDto> GetMySiteAsync(int userId)
        {
            var user = await _users.GetByIdAsync(userId);

            // An account with no employee behind it has no site. Saying so is
            // better than an empty page that looks like a loading failure.
            if (user?.EmployeeID is not { } employeeId)
                return new FieldSiteDto { IsFieldUser = false };

            var employee = await _employees.GetByIdAsync(employeeId);
            var mine = await GetMyProjectIdsAsync(userId);

            var site = new FieldSiteDto
            {
                IsFieldUser = true,
                EmployeeName = employee?.FullName ?? user.FullName,
                Designation = employee?.Designation ?? string.Empty
            };

            // Their own pending requests, counted per site, so a card can say
            // what is still waiting on the office.
            var pending = (await _requests.GetAllAsync())
                .Where(r => r.Status == "Pending" && r.RequestedByUserID == userId)
                .GroupBy(r => r.ProjectID)
                .ToDictionary(g => g.Key ?? 0, g => g.Count());

            foreach (var projectId in mine)
            {
                var project = await _projects.GetByIdAsync(projectId);
                if (project is null) continue;

                // Wages are never shown in the field, so the sheet is asked
                // for without them.
                var sheet = (await _attendance.GetSheetAsync(projectId, null, false)).Data;

                site.Sites.Add(new FieldProjectCardDto
                {
                    ProjectID = project.ProjectID,
                    Title = project.Title,
                    Location = project.Location,
                    Status = project.Status,
                    Progress = project.Progress,
                    CurrentPhase = project.CurrentPhase,
                    WorkersOnSite = sheet is null
                        ? 0
                        : sheet.MonthlyStaff.Count(w => w.OnSiteThisDate) +
                          sheet.DailyWorkers.Count(w => w.OnSiteThisDate),
                    PresentToday = sheet?.PresentCount ?? 0,
                    UnmarkedToday = sheet?.UnmarkedCount ?? 0,
                    PendingRequests = pending.GetValueOrDefault(projectId)
                });
            }

            return site;
        }

        public async Task<FieldSiteInfoDto?> GetSiteInfoAsync(int userId, int projectId)
        {
            if (!await OwnsProjectAsync(userId, projectId)) return null;

            var project = await _projects.GetByIdAsync(projectId);
            if (project is null) return null;

            // Everything about the work, nothing about the money. The budget
            // and the client's terms are not the site's business.
            return new FieldSiteInfoDto
            {
                ProjectID = project.ProjectID,
                Title = project.Title,
                Location = project.Location,
                ProjectType = project.ProjectType,
                AreaSize = project.AreaSize,
                Description = project.Description,
                StartDate = project.StartDate,
                ExpectedEndDate = project.ExpectedEndDate,
                Status = project.Status,
                Progress = project.Progress,
                Phases = project.Phases
            };
        }

        public async Task<AttendanceSheetDto?> GetSheetAsync(
            int userId, int projectId, DateOnly? date)
        {
            if (!await OwnsProjectAsync(userId, projectId)) return null;

            // showWages is false here and nowhere is it configurable. What a
            // man is paid is not site business, and passing false means the
            // figure never leaves the server rather than being hidden on it.
            return (await _attendance.GetSheetAsync(projectId, date, false)).Data;
        }

        public async Task<(AttendanceSheetDto? Sheet, string? Error)> MarkAttendanceAsync(
            int userId, int projectId, MarkAttendanceDto dto)
        {
            if (!await OwnsProjectAsync(userId, projectId))
                return (null, null);

            var result = await _attendance.SaveAsync(projectId, dto, false);

            // Every rule about what may be marked already lives in the
            // attendance service. This adds whose site it is, and nothing more.
            return result.Success ? (result.Data, null) : (null, result.Error);
        }

        public async Task<List<PhaseDto>?> GetPhasesAsync(int userId, int projectId)
        {
            if (!await OwnsProjectAsync(userId, projectId)) return null;

            var project = await _projects.GetByIdAsync(projectId);
            return project?.Phases;
        }

        public async Task<(List<PhaseDto>? Phases, string? Error)> UpdateProgressAsync(
            int userId, int projectId, FieldProgressDto dto)
        {
            if (!await OwnsProjectAsync(userId, projectId))
                return (null, null);

            var project = await _projects.GetByIdAsync(projectId);
            if (project is null) return (null, null);

            // The phase has to be one of this site's own, or an engineer could
            // move a phase on a project they have never been near.
            var phase = project.Phases.FirstOrDefault(p => p.PhaseID == dto.PhaseID);
            if (phase is null)
                return (null, "That phase does not belong to this site.");

            if (dto.Progress is < 0 or > 100)
                return (null, "Progress must be between 0 and 100.");

            // Only the figure moves. The name and the status are passed back
            // unchanged, so renaming a phase is not something the site can do;
            // the project service works the status out from the progress.
            var result = await _projects.UpdatePhaseAsync(dto.PhaseID, new UpdatePhaseDto
            {
                Name = phase.Name,
                Status = phase.Status,
                Progress = dto.Progress
            });

            if (!result.Success)
                return (null, result.Error);

            var refreshed = await _projects.GetByIdAsync(projectId);
            return (refreshed?.Phases ?? [], null);
        }

        public async Task<FieldRequestOptionsDto?> GetRequestOptionsAsync(
            int userId, int projectId)
        {
            if (!await OwnsProjectAsync(userId, projectId)) return null;

            var project = await _projects.GetByIdAsync(projectId);
            if (project is null) return null;

            // Stock is deliberately not offered here. The site asks for what
            // the work needs; whether there is enough is answered when the
            // request is reviewed, not while it is being written.
            var materials = (await _materials.GetAllAsync())
                .Where(m => string.Equals(m.Status, "Active", StringComparison.OrdinalIgnoreCase))
                .OrderBy(m => m.Name)
                .Select(m => new FieldMaterialDto
                {
                    MaterialID = m.MaterialID,
                    Name = m.Name,
                    Unit = m.Unit
                })
                .ToList();

            return new FieldRequestOptionsDto
            {
                Materials = materials,
                Phases = project.Phases
                    .OrderBy(p => p.OrderNo)
                    .Select(p => new FieldPhaseDto { PhaseID = p.PhaseID, Name = p.Name })
                    .ToList()
            };
        }

        public async Task<(MaterialRequestDto? Request, string? Error)> CreateRequestAsync(
            int userId, string userName, int projectId, CreateMaterialRequestDto dto)
        {
            if (!await OwnsProjectAsync(userId, projectId))
                return (null, null);

            // The site comes from the address, never from the body. Otherwise
            // an engineer could raise a request against a project they have
            // never been near by putting its id in the payload.
            dto.ProjectID = projectId;

            var result = await _requests.CreateAsync(dto, userId, userName);

            return result.Success ? (result.Data, null) : (null, result.Error);
        }

        public async Task<List<MaterialRequestDto>> GetMyRequestsAsync(int userId) =>
            (await _requests.GetAllAsync())
                .Where(r => r.RequestedByUserID == userId)
                .ToList();

        public async Task<(MaterialRequestDto? Request, string? Error)> CancelRequestAsync(
            int userId, int requestId)
        {
            // Who may withdraw what is the request module's own rule, so it is
            // asked rather than repeated here.
            var result = await _requests.CancelAsync(requestId, userId);

            return result.Success ? (result.Data, null) : (null, result.Error);
        }

        // A placement that is open and running on the given day.
        private static bool IsCurrent(Assignment a, DateOnly day) =>
            a.Status == "Active" &&
            a.StartDate <= day &&
            (a.EndDate is null || day <= a.EndDate);
    }
}
