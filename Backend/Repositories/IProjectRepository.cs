using Backend.Models.Entities;

namespace Backend.Repositories
{
    public interface IProjectRepository
    {
        // Both of these bring the client and the phases with them, because every
        // caller needs the client's name and the phases are what the progress is
        // worked out from.
        Task<List<Project>> GetAllAsync();
        Task<Project?> GetByIdAsync(int id);

        Task AddAsync(Project project);
        void Remove(Project project);

        // Phases are reached through their own id, since the screen edits one at
        // a time without reloading the project.
        Task<ProjectPhase?> GetPhaseAsync(int phaseId);
        Task<List<ProjectPhase>> GetPhasesAsync(int projectId);
        Task AddPhaseAsync(ProjectPhase phase);
        void RemovePhase(ProjectPhase phase);

        // The position a newly added phase takes: the end of the list.
        Task<int> NextPhaseOrderAsync(int projectId);

        Task SaveAsync();
    }
}
