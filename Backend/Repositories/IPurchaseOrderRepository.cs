using Backend.Models.Entities;

namespace Backend.Repositories
{
    public interface IPurchaseOrderRepository
    {
        // Orders come with their lines; an order without them says nothing.
        Task<List<PurchaseOrder>> GetAllAsync();
        Task<PurchaseOrder?> GetByIdAsync(int id);

        Task AddAsync(PurchaseOrder order);
        void Remove(PurchaseOrder order);
        void RemoveItems(IEnumerable<PurchaseOrderItem> items);

        Task SaveAsync();
    }
}
