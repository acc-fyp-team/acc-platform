using Backend.Models.DTOs;

namespace Backend.Repositories
{
    // One method per searchable module. They are separate so the service can
    // call only the ones the signed-in user is allowed to see.
    public interface ISearchRepository
    {
        Task<List<SearchHitDto>> ClientsAsync(string q, int take);
        Task<List<SearchHitDto>> EmployeesAsync(string q, int take);
        Task<List<SearchHitDto>> ProjectsAsync(string q, int take);
        Task<List<SearchHitDto>> MaterialsAsync(string q, int take);
        Task<List<SearchHitDto>> SuppliersAsync(string q, int take);
        Task<List<SearchHitDto>> AssignmentsAsync(string q, int take);
        Task<List<SearchHitDto>> UsersAsync(string q, int take);
    }
}
