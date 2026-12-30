using Backend.Data;
using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Repositories
{
    // Repository layer: database access only.
    public class MaterialRequestRepository : IMaterialRequestRepository
    {
        private readonly AppDbContext _db;

        public MaterialRequestRepository(AppDbContext db)
        {
            _db = db;
        }

        // Newest first: the review screen is read from the latest request back.
        public Task<List<MaterialRequest>> GetAllAsync() =>
            _db.MaterialRequests
               .Include(r => r.Material)
               .OrderByDescending(r => r.RequestID)
               .ToListAsync();

        public Task<MaterialRequest?> GetByIdAsync(int id) =>
            _db.MaterialRequests
               .Include(r => r.Material)
               .FirstOrDefaultAsync(r => r.RequestID == id);

        public async Task AddAsync(MaterialRequest request) =>
            await _db.MaterialRequests.AddAsync(request);

        public void Remove(MaterialRequest request) =>
            _db.MaterialRequests.Remove(request);

        public Task SaveAsync() => _db.SaveChangesAsync();
    }
}
