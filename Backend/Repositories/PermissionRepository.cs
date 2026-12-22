using Backend.Data;
using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Repositories
{
    // Repository layer: database access only.
    public class PermissionRepository : IPermissionRepository
    {
        private readonly AppDbContext _db;

        public PermissionRepository(AppDbContext db)
        {
            _db = db;
        }

        public Task<List<UserPermission>> GetByUserAsync(int userId) =>
            _db.UserPermissions
               .Where(p => p.UserID == userId)
               .OrderBy(p => p.Module).ThenBy(p => p.Action)
               .ToListAsync();

        // One row is stored per user, module and action, so counting the allowed
        // View rows of a user counts the modules they can open.
        public async Task<Dictionary<int, int>> GetViewCountsAsync()
        {
            var rows = await _db.UserPermissions
                .Where(p => p.Action == "View" && p.IsAllowed)
                .GroupBy(p => p.UserID)
                .Select(g => new { UserID = g.Key, Modules = g.Count() })
                .ToListAsync();

            return rows.ToDictionary(r => r.UserID, r => r.Modules);
        }

        public Task<UserPermission?> FindAsync(int userId, string module, string action) =>
            _db.UserPermissions.FirstOrDefaultAsync(p =>
                p.UserID == userId && p.Module == module && p.Action == action);

        public async Task AddAsync(UserPermission permission) =>
            await _db.UserPermissions.AddAsync(permission);

        public Task SaveAsync() => _db.SaveChangesAsync();
    }
}
