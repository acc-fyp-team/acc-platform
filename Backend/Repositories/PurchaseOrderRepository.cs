using Backend.Data;
using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Repositories
{
    // Repository layer: database access only.
    public class PurchaseOrderRepository : IPurchaseOrderRepository
    {
        private readonly AppDbContext _db;

        public PurchaseOrderRepository(AppDbContext db)
        {
            _db = db;
        }

        // Outstanding orders first, then the most recent: the list should open
        // on what still needs doing.
        public Task<List<PurchaseOrder>> GetAllAsync() =>
            _db.PurchaseOrders
               .Include(o => o.Items)
               .OrderBy(o => o.Status == "Received" || o.Status == "Cancelled" ? 1 : 0)
               .ThenByDescending(o => o.PurchaseOrderID)
               .ToListAsync();

        public Task<PurchaseOrder?> GetByIdAsync(int id) =>
            _db.PurchaseOrders
               .Include(o => o.Items)
               .FirstOrDefaultAsync(o => o.PurchaseOrderID == id);

        public async Task AddAsync(PurchaseOrder order) =>
            await _db.PurchaseOrders.AddAsync(order);

        public void Remove(PurchaseOrder order) =>
            _db.PurchaseOrders.Remove(order);

        public void RemoveItems(IEnumerable<PurchaseOrderItem> items) =>
            _db.PurchaseOrderItems.RemoveRange(items);

        public Task SaveAsync() => _db.SaveChangesAsync();
    }
}
