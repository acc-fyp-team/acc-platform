using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: the rules about attendance live here.
    public class AttendanceService : IAttendanceService
    {
        private const string Present = "Present";
        private const string Absent = "Absent";
        private const string Monthly = "Monthly";

        private static readonly string[] Statuses = [Present, Absent];

        // A project in one of these is finished with: its sheet can be read
        // but nothing new marked on it.
        private static readonly string[] ClosedProjects = ["Completed", "Cancelled"];

        private readonly IAttendanceRepository _repository;

        public AttendanceService(IAttendanceRepository repository)
        {
            _repository = repository;
        }

        public async Task<List<AttendanceProjectCardDto>> GetProjectCardsAsync()
        {
            var projects = await _repository.GetProjectsAsync();
            var assignments = await _repository.GetAssignmentsAsync();
            var today = Today();

            return projects.Select(p =>
            {
                var onProject = assignments.Where(a => a.ProjectID == p.ProjectID).ToList();
                var onSite = onProject.Where(a => Covers(a, today)).ToList();

                return new AttendanceProjectCardDto
                {
                    ProjectID = p.ProjectID,
                    Title = p.Title,
                    Location = p.Location,
                    Status = p.Status,
                    SiteIncharge = InchargeOf(onSite),
                    WorkersCount = onSite.Count
                };
            }).ToList();
        }

        public async Task<AttendanceResult> GetSheetAsync(
            int projectId, DateOnly? date, bool showWages)
        {
            var project = await _repository.GetProjectAsync(projectId);
            if (project is null)
                return new AttendanceResult(false, 404, "Project not found.", null);

            var on = date ?? Today();

            // Attendance is a record of what happened, so it cannot be opened
            // for a day that has not happened yet.
            if (on > Today())
                return new AttendanceResult(false, 400,
                    "Attendance cannot be opened for a future date.", null);

            var assignments = await _repository.GetAssignmentsForProjectAsync(projectId);
            var records = await _repository.GetForAssignmentsAsync(
                assignments.Select(a => a.AssignmentID));

            var byAssignment = records
                .GroupBy(r => r.AssignmentID)
                .ToDictionary(g => g.Key, g => g.ToDictionary(r => r.Date, r => r));

            var workers = assignments
                .Select(a => ToWorker(a, byAssignment.GetValueOrDefault(a.AssignmentID), on, showWages))
                .ToList();

            // Only people actually on site that day are counted. Someone whose
            // placement had not started is not "unmarked", they were not there.
            var onSite = workers.Where(w => w.OnSiteThisDate).ToList();

            var sheet = new AttendanceSheetDto
            {
                ProjectID = project.ProjectID,
                ProjectTitle = project.Title,
                Location = project.Location,
                Status = project.Status,
                SiteIncharge = InchargeOf(assignments.Where(a => Covers(a, on))),
                Date = on,
                IsReadOnly = ClosedProjects.Contains(project.Status),
                ShowWages = showWages,
                MonthlyStaff = workers.Where(w => w.WageType == Monthly).ToList(),
                DailyWorkers = workers.Where(w => w.WageType != Monthly).ToList(),
                PresentCount = onSite.Count(w => w.Status == Present),
                AbsentCount = onSite.Count(w => w.Status == Absent),
                UnmarkedCount = onSite.Count(w => w.Status is null)
            };

            return new AttendanceResult(true, 200, null, sheet);
        }

        public async Task<AttendanceResult> SaveAsync(
            int projectId, MarkAttendanceDto dto, bool showWages)
        {
            var project = await _repository.GetProjectAsync(projectId);
            if (project is null)
                return new AttendanceResult(false, 404, "Project not found.", null);

            if (ClosedProjects.Contains(project.Status))
                return new AttendanceResult(false, 400,
                    $"{project.Title} is {project.Status.ToLower()}, " +
                    "so attendance can no longer be marked on it.", null);

            if (dto.Date > Today())
                return new AttendanceResult(false, 400,
                    "Attendance cannot be marked for a future date.", null);

            if (dto.Entries.Count == 0)
                return new AttendanceResult(false, 400, "Nothing to save.", null);

            var assignments = (await _repository.GetAssignmentsForProjectAsync(projectId))
                .ToDictionary(a => a.AssignmentID);

            // Every entry is checked before a single one is written, so a bad
            // row cannot leave half a day saved.
            foreach (var entry in dto.Entries)
            {
                if (!assignments.TryGetValue(entry.AssignmentID, out var assignment))
                    return new AttendanceResult(false, 400,
                        "One of these workers is not placed on this project.", null);

                if (!Statuses.Contains(entry.Status))
                    return new AttendanceResult(false, 400,
                        "Attendance must be marked Present or Absent.", null);

                if (!Covers(assignment, dto.Date))
                    return new AttendanceResult(false, 400,
                        $"{assignment.Employee?.FullName ?? "This worker"} was not placed on " +
                        "this project on that date.", null);
            }

            var existing = (await _repository.GetForDateAsync(
                    dto.Entries.Select(e => e.AssignmentID), dto.Date))
                .ToDictionary(r => r.AssignmentID);

            var now = DateTime.UtcNow;

            foreach (var entry in dto.Entries)
            {
                var note = string.IsNullOrWhiteSpace(entry.Note) ? null : entry.Note.Trim();

                // Marking the same day again corrects it in place. A second row
                // for one day would make the sheet depend on which was read.
                if (existing.TryGetValue(entry.AssignmentID, out var row))
                {
                    row.Status = entry.Status;
                    row.Note = note;
                    row.UpdatedAt = now;
                    continue;
                }

                await _repository.AddAsync(new Attendance
                {
                    AssignmentID = entry.AssignmentID,
                    Date = dto.Date,
                    Status = entry.Status,
                    Note = note,
                    CreatedAt = now,
                    UpdatedAt = now
                });
            }

            await _repository.SaveAsync();

            return await GetSheetAsync(projectId, dto.Date, showWages);
        }

        // ----------------------------------------------------------- helpers

        private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow);

        // Whether a placement was running on the given day.
        private static bool Covers(Assignment a, DateOnly date) =>
            a.StartDate <= date && (a.EndDate is null || date <= a.EndDate);

        // Whoever is placed as site incharge. The role is written by hand when
        // the placement is made, so it is matched loosely rather than against
        // one exact spelling.
        private static string InchargeOf(IEnumerable<Assignment> assignments) =>
            assignments.FirstOrDefault(a =>
                a.Role.Contains("incharge", StringComparison.OrdinalIgnoreCase))
                ?.Employee?.FullName ?? "Not assigned";

        private static AttendanceWorkerDto ToWorker(
            Assignment a,
            Dictionary<DateOnly, Attendance>? records,
            DateOnly on,
            bool showWages)
        {
            records ??= [];
            records.TryGetValue(on, out var today);

            return new AttendanceWorkerDto
            {
                AssignmentID = a.AssignmentID,
                EmployeeID = a.EmployeeID,
                EmployeeName = a.Employee?.FullName ?? string.Empty,
                Role = a.Role,
                WageType = a.WageType,
                // Zero rather than hidden by the screen: a figure this viewer
                // may not see never leaves the server.
                WageAmount = showWages ? a.WageAmount : 0m,
                StartDate = a.StartDate,
                EndDate = a.EndDate,
                OnSiteThisDate = Covers(a, on),
                Status = today?.Status,
                Note = today?.Note,
                Timeline = BuildTimeline(a, records)
            };
        }

        // How far back the run of days goes. A placement can run for years,
        // and sending every one of its days for every worker on the sheet
        // would be a large payload nobody reads. Two months is more than a
        // strip of days can show at once.
        private const int TimelineDays = 60;

        // The recent days of the placement, marked or not. A day that was
        // never marked reads differently from one marked absent, which is the
        // whole point of showing the run.
        private static List<AttendanceDayDto> BuildTimeline(
            Assignment a, Dictionary<DateOnly, Attendance> records)
        {
            var last = a.EndDate is { } end && end < Today() ? end : Today();

            // Never before the placement began.
            var first = last.AddDays(-(TimelineDays - 1));
            if (first < a.StartDate) first = a.StartDate;

            var days = new List<AttendanceDayDto>();
            for (var day = first; day <= last; day = day.AddDays(1))
            {
                days.Add(new AttendanceDayDto
                {
                    Date = day,
                    Status = records.GetValueOrDefault(day)?.Status
                });
            }

            return days;
        }
    }
}
