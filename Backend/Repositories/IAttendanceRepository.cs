using Backend.Models.Entities;

namespace Backend.Repositories
{
    public interface IAttendanceRepository
    {
        Task<List<Project>> GetProjectsAsync();
        Task<Project?> GetProjectAsync(int projectId);

        // Placements come with the person on them, since every sheet and card
        // shows names. Assignments are queried on their own rather than
        // through the project, which carries no navigation to them.
        Task<List<Assignment>> GetAssignmentsAsync();
        Task<List<Assignment>> GetAssignmentsForProjectAsync(int projectId);

        // Every record for the given placements. The sheet needs all of them,
        // not just the chosen day, because each worker's whole run of days is
        // shown underneath.
        Task<List<Attendance>> GetForAssignmentsAsync(IEnumerable<int> assignmentIds);

        // Used when saving: the existing rows for one day, to update in place
        // rather than adding a second record for the same day.
        Task<List<Attendance>> GetForDateAsync(IEnumerable<int> assignmentIds, DateOnly date);

        // Whether a placement has any attendance at all. One that has is
        // history, and is ended rather than deleted.
        Task<bool> ExistsForAssignmentAsync(int assignmentId);

        Task AddAsync(Attendance attendance);

        Task SaveAsync();
    }
}
