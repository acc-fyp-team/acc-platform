using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: all the rules about projects live here.
    public class ProjectService : IProjectService
    {
        private static readonly string[] ProjectStatuses =
            ["In Progress", "On Hold", "Completed", "Cancelled"];

        private static readonly string[] PhaseStatuses =
            ["Pending", "In Progress", "Completed"];

        // The order a site manager wants to see: work in hand first, finished
        // and dropped work last.
        private static readonly Dictionary<string, int> StatusRank = new()
        {
            ["In Progress"] = 0,
            ["On Hold"] = 1,
            ["Completed"] = 2,
            ["Cancelled"] = 3
        };

        private readonly IProjectRepository _projects;
        private readonly IClientService _clients;

        public ProjectService(IProjectRepository projects, IClientService clients)
        {
            _projects = projects;
            _clients = clients;
        }

        public async Task<List<ProjectDto>> GetAllAsync()
        {
            var projects = await _projects.GetAllAsync();

            // Sorted here rather than in the database because progress is worked
            // out from the phases and so does not exist as a column to sort on.
            return projects
                .Select(ToDto)
                .OrderBy(p => StatusRank.GetValueOrDefault(p.Status, 9))
                .ThenByDescending(p => p.Progress)
                .ThenByDescending(p => p.ProjectID)
                .ToList();
        }

        public async Task<ProjectDto?> GetByIdAsync(int id)
        {
            var project = await _projects.GetByIdAsync(id);
            return project is null ? null : ToDto(project);
        }

        public async Task<ProjectResult> CreateAsync(CreateProjectDto dto)
        {
            var error = await ValidateAsync(dto);
            if (error is not null)
                return new ProjectResult(false, 400, error, null);

            var project = new Project
            {
                Title = dto.Title.Trim(),
                ClientID = dto.ClientID,
                ProjectType = dto.ProjectType.Trim(),
                AreaSize = dto.AreaSize.Trim(),
                Location = dto.Location.Trim(),
                Description = Clean(dto.Description),
                StartDate = dto.StartDate,
                ExpectedEndDate = dto.ExpectedEndDate,
                Budget = dto.Budget,
                Status = "In Progress",
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            await _projects.AddAsync(project);
            await _projects.SaveAsync();

            // Read back so the client's name comes with it, which the screen
            // shows as soon as the project appears.
            return new ProjectResult(true, 201, null, await GetByIdAsync(project.ProjectID));
        }

        public async Task<ProjectResult> UpdateAsync(int id, CreateProjectDto dto)
        {
            var project = await _projects.GetByIdAsync(id);
            if (project is null)
                return new ProjectResult(false, 404, "Project not found.", null);

            var error = await ValidateAsync(dto);
            if (error is not null)
                return new ProjectResult(false, 400, error, null);

            project.Title = dto.Title.Trim();
            project.ClientID = dto.ClientID;
            project.ProjectType = dto.ProjectType.Trim();
            project.AreaSize = dto.AreaSize.Trim();
            project.Location = dto.Location.Trim();
            project.Description = Clean(dto.Description);
            project.StartDate = dto.StartDate;
            project.ExpectedEndDate = dto.ExpectedEndDate;
            project.Budget = dto.Budget;
            project.UpdatedAt = DateTime.UtcNow;

            await _projects.SaveAsync();

            return new ProjectResult(true, 200, null, await GetByIdAsync(id));
        }

        public async Task<ProjectResult> ChangeStatusAsync(int id, UpdateProjectStatusDto dto)
        {
            var project = await _projects.GetByIdAsync(id);
            if (project is null)
                return new ProjectResult(false, 404, "Project not found.", null);

            var status = dto.Status?.Trim() ?? string.Empty;
            if (!ProjectStatuses.Contains(status))
                return new ProjectResult(false, 400,
                    $"Status must be one of: {string.Join(", ", ProjectStatuses)}.", null);

            project.Status = status;
            project.UpdatedAt = DateTime.UtcNow;

            await _projects.SaveAsync();

            return new ProjectResult(true, 200, null, await GetByIdAsync(id));
        }

        public async Task<ProjectResult> DeleteAsync(int id)
        {
            var project = await _projects.GetByIdAsync(id);
            if (project is null)
                return new ProjectResult(false, 404, "Project not found.", null);

            _projects.Remove(project);
            await _projects.SaveAsync();

            return new ProjectResult(true, 200, null, null);
        }

        // ------------------------------------------------------------ phases

        public async Task<PhaseResult> AddPhaseAsync(int projectId, CreatePhaseDto dto)
        {
            var project = await _projects.GetByIdAsync(projectId);
            if (project is null)
                return new PhaseResult(false, 404, "Project not found.", null, null);

            var name = dto.Name?.Trim() ?? string.Empty;
            if (name.Length == 0)
                return new PhaseResult(false, 400, "A phase name is required.", null, null);

            if (project.Phases.Any(p => string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase)))
                return new PhaseResult(false, 400, "This project already has a phase with that name.", null, null);

            var phase = new ProjectPhase
            {
                ProjectID = projectId,
                Name = name,
                OrderNo = await _projects.NextPhaseOrderAsync(projectId),
                Status = "Pending",
                Progress = 0,
                CreatedAt = DateTime.UtcNow
            };

            await _projects.AddPhaseAsync(phase);
            await _projects.SaveAsync();

            return new PhaseResult(true, 201, null, ToPhaseDto(phase), await GetByIdAsync(projectId));
        }

        public async Task<PhaseResult> UpdatePhaseAsync(int phaseId, UpdatePhaseDto dto)
        {
            var phase = await _projects.GetPhaseAsync(phaseId);
            if (phase is null)
                return new PhaseResult(false, 404, "Phase not found.", null, null);

            var name = dto.Name?.Trim() ?? string.Empty;
            if (name.Length == 0)
                return new PhaseResult(false, 400, "A phase name is required.", null, null);

            var status = dto.Status?.Trim() ?? string.Empty;
            if (!PhaseStatuses.Contains(status))
                return new PhaseResult(false, 400,
                    $"Status must be one of: {string.Join(", ", PhaseStatuses)}.", null, null);

            if (dto.Progress is < 0 or > 100)
                return new PhaseResult(false, 400, "Progress must be between 0 and 100.", null, null);

            var (finalStatus, finalProgress) = Reconcile(status, dto.Progress);

            phase.Name = name;
            phase.Status = finalStatus;
            phase.Progress = finalProgress;
            phase.UpdatedAt = DateTime.UtcNow;

            await _projects.SaveAsync();

            return new PhaseResult(true, 200, null, ToPhaseDto(phase), await GetByIdAsync(phase.ProjectID));
        }

        public async Task<PhaseResult> DeletePhaseAsync(int phaseId)
        {
            var phase = await _projects.GetPhaseAsync(phaseId);
            if (phase is null)
                return new PhaseResult(false, 404, "Phase not found.", null, null);

            var projectId = phase.ProjectID;

            _projects.RemovePhase(phase);
            await _projects.SaveAsync();

            // The numbers left behind would have a gap, which the next reorder
            // would carry forward, so they are closed up now.
            await RenumberAsync(projectId);

            return new PhaseResult(true, 200, null, null, await GetByIdAsync(projectId));
        }

        public async Task<ProjectResult> ReorderPhasesAsync(int projectId, ReorderPhasesDto dto)
        {
            var phases = await _projects.GetPhasesAsync(projectId);
            if (phases.Count == 0)
                return new ProjectResult(false, 404, "This project has no phases.", null);

            var wanted = dto.PhaseIDs ?? new List<int>();

            // The new order has to be the same set of phases, just rearranged.
            // Anything else would silently drop a phase or bring in one from
            // another project.
            if (wanted.Count != phases.Count ||
                wanted.Distinct().Count() != wanted.Count ||
                wanted.Any(id => phases.All(p => p.PhaseID != id)))
                return new ProjectResult(false, 400,
                    "The new order must list each of this project's phases exactly once.", null);

            for (var i = 0; i < wanted.Count; i++)
            {
                var phase = phases.First(p => p.PhaseID == wanted[i]);
                phase.OrderNo = i + 1;
                phase.UpdatedAt = DateTime.UtcNow;
            }

            await _projects.SaveAsync();

            return new ProjectResult(true, 200, null, await GetByIdAsync(projectId));
        }

        // ----------------------------------------------------------- helpers

        private async Task<string?> ValidateAsync(CreateProjectDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Title))
                return "A title is required.";

            if (await _clients.GetByIdAsync(dto.ClientID) is null)
                return "Choose a client for this project.";

            if (dto.Budget < 0)
                return "The budget cannot be negative.";

            if (dto.StartDate.HasValue && dto.ExpectedEndDate.HasValue &&
                dto.ExpectedEndDate.Value < dto.StartDate.Value)
                return "The expected end date cannot be before the start date.";

            return null;
        }

        // A phase at 100 is finished, and a finished phase is at 100. Settling
        // that here means the screen can never show "Completed" at 60 percent.
        private static (string Status, int Progress) Reconcile(string status, int progress)
        {
            if (status == "Completed") return ("Completed", 100);
            if (progress >= 100) return ("Completed", 100);
            if (status == "Pending" && progress > 0) return ("In Progress", progress);
            return (status, progress);
        }

        private async Task RenumberAsync(int projectId)
        {
            var phases = await _projects.GetPhasesAsync(projectId);

            for (var i = 0; i < phases.Count; i++)
                phases[i].OrderNo = i + 1;

            await _projects.SaveAsync();
        }

        private static string? Clean(string? text) =>
            string.IsNullOrWhiteSpace(text) ? null : text.Trim();

        private static ProjectDto ToDto(Project p)
        {
            var phases = p.Phases.OrderBy(ph => ph.OrderNo).ToList();

            return new ProjectDto
            {
                ProjectID = p.ProjectID,
                Title = p.Title,
                ClientID = p.ClientID,
                ClientName = p.Client?.FullName ?? string.Empty,
                ProjectType = p.ProjectType,
                AreaSize = p.AreaSize,
                Location = p.Location,
                Description = p.Description,
                StartDate = p.StartDate,
                ExpectedEndDate = p.ExpectedEndDate,
                Budget = p.Budget,
                Status = p.Status,

                // The average across phases. A project with nothing planned yet
                // shows zero rather than pretending to be complete.
                Progress = phases.Count == 0
                    ? 0
                    : (int)Math.Round(phases.Average(ph => (double)ph.Progress)),

                PhaseCount = phases.Count,
                CompletedPhases = phases.Count(ph => ph.Status == "Completed"),

                // Where the work stands: the first phase not yet finished.
                CurrentPhase = phases.FirstOrDefault(ph => ph.Status != "Completed")?.Name,

                Phases = phases.Select(ToPhaseDto).ToList(),
                CreatedAt = p.CreatedAt,
                UpdatedAt = p.UpdatedAt
            };
        }

        private static PhaseDto ToPhaseDto(ProjectPhase p) => new()
        {
            PhaseID = p.PhaseID,
            ProjectID = p.ProjectID,
            Name = p.Name,
            OrderNo = p.OrderNo,
            Status = p.Status,
            Progress = p.Progress,
            CreatedAt = p.CreatedAt,
            UpdatedAt = p.UpdatedAt
        };
    }
}
