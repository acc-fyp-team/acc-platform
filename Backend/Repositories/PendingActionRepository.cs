using Backend.Data;
using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Backend.Repositories
{
    // Repository layer: database access only.
    public class PendingActionRepository : IPendingActionRepository
    {
        private readonly AppDbContext _db;

        public PendingActionRepository(AppDbContext db)
        {
            _db = db;
        }

        // Newest first, so the screen opens on what just came in.
        public Task<List<PendingAction>> GetAllAsync() =>
            _db.PendingActions
               .OrderByDescending(p => p.PendingActionID)
               .ToListAsync();

        public Task<PendingAction?> GetByIdAsync(int id) =>
            _db.PendingActions.FirstOrDefaultAsync(p => p.PendingActionID == id);

        public Task<bool> HasPendingAsync(string module, int targetId) =>
            _db.PendingActions.AnyAsync(p =>
                p.Module == module && p.TargetID == targetId && p.Status == "Pending");

        public Task<int> GetPendingCountAsync() =>
            _db.PendingActions.CountAsync(p => p.Status == "Pending");

        public async Task AddAsync(PendingAction action) =>
            await _db.PendingActions.AddAsync(action);

        public async Task<bool> DeleteAsync(int id)
        {
            var action = await GetByIdAsync(id);
            if (action is null) return false;

            _db.PendingActions.Remove(action);
            await _db.SaveChangesAsync();
            return true;
        }

        // One DELETE statement rather than loading every row to remove it.
        public Task<int> DeleteAllAsync() => _db.PendingActions.ExecuteDeleteAsync();

        public Task SaveAsync() => _db.SaveChangesAsync();

        public Task<IDbContextTransaction> BeginTransactionAsync() =>
            _db.Database.BeginTransactionAsync();
    }
}
