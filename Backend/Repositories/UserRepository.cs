using Backend.Data;
using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Repositories
{
    // Repository layer: talks to the database only.
    // No business rules live here - those belong in the Service layer.
    public class UserRepository : IUserRepository
    {
        private readonly AppDbContext _db;

        public UserRepository(AppDbContext db)
        {
            _db = db;
        }

        public Task<User?> GetByUsernameAsync(string username) =>
            _db.Users.FirstOrDefaultAsync(u => u.Username == username);

        public Task<User?> GetByIdAsync(int userId) =>
            _db.Users.FirstOrDefaultAsync(u => u.UserID == userId);

        public async Task UpdateLastLoginAsync(User user)
        {
            user.LastLogin = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }

        public Task<List<User>> GetAllAsync() =>
            _db.Users.OrderByDescending(u => u.UserID).ToListAsync();

        // Case is ignored, so "Admin" and "admin" count as the same username.
        // excludeUserId lets an edit keep its own username without clashing with itself.
        public Task<bool> UsernameExistsAsync(string username, int? excludeUserId) =>
            _db.Users.AnyAsync(u =>
                u.Username.ToLower() == username.ToLower() &&
                (excludeUserId == null || u.UserID != excludeUserId));

        public Task<bool> EmailExistsAsync(string email, int? excludeUserId) =>
            _db.Users.AnyAsync(u =>
                u.Email.ToLower() == email.ToLower() &&
                (excludeUserId == null || u.UserID != excludeUserId));

        public async Task AddAsync(User user) => await _db.Users.AddAsync(user);

        public async Task RemoveWithPermissionsAsync(User user)
        {
            var permissions = await _db.UserPermissions
                .Where(p => p.UserID == user.UserID)
                .ToListAsync();

            _db.UserPermissions.RemoveRange(permissions);
            _db.Users.Remove(user);
        }

        public Task SaveAsync() => _db.SaveChangesAsync();
    }
}
