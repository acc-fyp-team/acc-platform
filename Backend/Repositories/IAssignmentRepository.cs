using Backend.Models.Entities;

namespace Backend.Repositories
{
    public interface IAssignmentRepository
    {
        // The employee and project come along, because every caller needs the
        // person's name and the project's title.
        Task<List<Assignment>> GetAllAsync();
        Task<Assignment?> GetByIdAsync(int id);

        // Used to check that the same person is not placed on the same project
        // twice over the same days.
        Task<List<Assignment>> GetByProjectAsync(int projectId);

        // Everything one person is placed on. Used to work out which sites
        // belong to a signed-in engineer.
        Task<List<Assignment>> GetByEmployeeAsync(int employeeId);

        Task AddAsync(Assignment assignment);
        void Remove(Assignment assignment);

        Task SaveAsync();
    }
}
