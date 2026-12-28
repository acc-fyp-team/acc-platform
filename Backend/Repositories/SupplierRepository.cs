using Backend.Data;
using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Repositories
{
    // Repository layer: database access only.
    public class SupplierRepository : ISupplierRepository
    {
        private readonly AppDbContext _db;

        public SupplierRepository(AppDbContext db)
        {
            _db = db;
        }

        public Task<List<Supplier>> GetAllAsync() =>
            _db.Suppliers
               .Include(s => s.Deliveries)
               .OrderBy(s => s.Name)
               .ToListAsync();

        public Task<Supplier?> GetByIdAsync(int id) =>
            _db.Suppliers
               .Include(s => s.Deliveries)
               .FirstOrDefaultAsync(s => s.SupplierID == id);

        public Task<bool> NameExistsAsync(string name, int? exceptId = null) =>
            _db.Suppliers.AnyAsync(s =>
                s.Name.ToLower() == name.ToLower() &&
                (exceptId == null || s.SupplierID != exceptId));

        public async Task AddAsync(Supplier supplier) =>
            await _db.Suppliers.AddAsync(supplier);

        public void Remove(Supplier supplier) =>
            _db.Suppliers.Remove(supplier);

        public Task SaveAsync() => _db.SaveChangesAsync();
    }
}
