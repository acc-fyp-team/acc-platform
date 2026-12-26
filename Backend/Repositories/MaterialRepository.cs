using Backend.Data;
using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Repositories
{
    // Repository layer: database access only.
    public class MaterialRepository : IMaterialRepository
    {
        private readonly AppDbContext _db;

        public MaterialRepository(AppDbContext db)
        {
            _db = db;
        }

        public Task<List<Material>> GetAllAsync() =>
            _db.Materials
               .Include(m => m.Transactions)
               .OrderBy(m => m.Name)
               .ToListAsync();

        public Task<Material?> GetByIdAsync(int id) =>
            _db.Materials
               .Include(m => m.Transactions)
               .FirstOrDefaultAsync(m => m.MaterialID == id);

        public Task<bool> NameExistsAsync(string name, int? excludeId) =>
            _db.Materials.AnyAsync(m =>
                m.Name.ToLower() == name.ToLower() &&
                (excludeId == null || m.MaterialID != excludeId));

        public async Task AddAsync(Material material) => await _db.Materials.AddAsync(material);

        public void Remove(Material material) => _db.Materials.Remove(material);

        public Task<List<MaterialTransaction>> GetHistoryAsync(int materialId) =>
            _db.MaterialTransactions
               .Include(t => t.Material)
               .Where(t => t.MaterialID == materialId)
               .OrderByDescending(t => t.TransactionID)
               .ToListAsync();

        public Task<MaterialTransaction?> GetTransactionAsync(int transactionId) =>
            _db.MaterialTransactions
               .Include(t => t.Material)
               .FirstOrDefaultAsync(t => t.TransactionID == transactionId);

        public async Task AddTransactionAsync(MaterialTransaction transaction) =>
            await _db.MaterialTransactions.AddAsync(transaction);

        // Finished and cancelled projects are left out: stock issued to them
        // would be stock going nowhere.
        public Task<List<Project>> GetOpenProjectsAsync() =>
            _db.Projects
               .Include(p => p.Phases.OrderBy(ph => ph.OrderNo))
               .Where(p => p.Status == "In Progress" || p.Status == "On Hold")
               .OrderBy(p => p.Title)
               .ToListAsync();

        public Task SaveAsync() => _db.SaveChangesAsync();
    }
}
