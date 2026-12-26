using Backend.Models.Entities;

namespace Backend.Repositories
{
    public interface IMaterialRepository
    {
        // Both bring the transactions with them, because stock is worked out
        // from those and every caller needs it.
        Task<List<Material>> GetAllAsync();
        Task<Material?> GetByIdAsync(int id);

        Task<bool> NameExistsAsync(string name, int? excludeId);

        Task AddAsync(Material material);
        void Remove(Material material);

        // Newest first: a history is read from the most recent movement back.
        Task<List<MaterialTransaction>> GetHistoryAsync(int materialId);
        Task<MaterialTransaction?> GetTransactionAsync(int transactionId);
        Task AddTransactionAsync(MaterialTransaction transaction);

        // The projects stock can still be issued to, with their phases.
        Task<List<Project>> GetOpenProjectsAsync();

        Task SaveAsync();
    }
}
