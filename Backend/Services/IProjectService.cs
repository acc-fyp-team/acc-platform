using Backend.Models.DTOs;

namespace Backend.Services
{
    public record ProjectResult(bool Success, int StatusCode, string? Error, ProjectDto? Data);

    // A phase operation answers with the phase it touched and the project it
    // belongs to, because changing a phase changes the project's progress and
    // the screen shows both.
    public record PhaseResult(
        bool Success, int StatusCode, string? Error, PhaseDto? Phase, ProjectDto? Project);

    public interface IProjectService
    {
        Task<List<ProjectDto>> GetAllAsync();
        Task<ProjectDto?> GetByIdAsync(int id);

        Task<ProjectResult> CreateAsync(CreateProjectDto dto);
        Task<ProjectResult> UpdateAsync(int id, CreateProjectDto dto);
        Task<ProjectResult> ChangeStatusAsync(int id, UpdateProjectStatusDto dto);
        Task<ProjectResult> DeleteAsync(int id);

        Task<PhaseResult> AddPhaseAsync(int projectId, CreatePhaseDto dto);
        Task<PhaseResult> UpdatePhaseAsync(int phaseId, UpdatePhaseDto dto);
        Task<PhaseResult> DeletePhaseAsync(int phaseId);
        Task<ProjectResult> ReorderPhasesAsync(int projectId, ReorderPhasesDto dto);
    }
}
