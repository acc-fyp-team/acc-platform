using Backend.Models.Entities;

namespace Backend.Repositories
{
    public interface IMaterialRequestRepository
    {
        // The material comes along for its name and unit. How much stock there
        // is comes from the material service, so that figure is worked out in
        // one place only.
        Task<List<MaterialRequest>> GetAllAsync();
        Task<MaterialRequest?> GetByIdAsync(int id);

        Task AddAsync(MaterialRequest request);

        Task SaveAsync();
    }
}
