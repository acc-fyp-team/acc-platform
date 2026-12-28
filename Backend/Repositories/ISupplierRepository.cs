using Backend.Models.Entities;

namespace Backend.Repositories
{
    public interface ISupplierRepository
    {
        // Deliveries come along, because what has been bought from a supplier
        // is worked out from them on every read.
        Task<List<Supplier>> GetAllAsync();
        Task<Supplier?> GetByIdAsync(int id);

        // Name match, ignoring case, so the same supplier is not entered twice.
        // The id to skip is the supplier being edited, which is allowed to keep
        // its own name.
        Task<bool> NameExistsAsync(string name, int? exceptId = null);

        Task AddAsync(Supplier supplier);
        void Remove(Supplier supplier);

        Task SaveAsync();
    }
}
