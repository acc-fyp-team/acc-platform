using Backend.Models.Entities;

namespace Backend.Repositories
{
    // The database operations the rest of the app needs for users.
    public interface IUserRepository
    {
        Task<User?> GetByUsernameAsync(string username);
        Task<User?> GetByIdAsync(int userId);
        Task UpdateLastLoginAsync(User user);

        // Every user, newest first. The list is not filtered here on purpose:
        // the screen counts active and inactive users for its summary cards, so
        // it needs the whole list. A company has tens of users, not thousands.
        Task<List<User>> GetAllAsync();

        Task<bool> UsernameExistsAsync(string username, int? excludeUserId);
        Task<bool> EmailExistsAsync(string email, int? excludeUserId);

        Task AddAsync(User user);

        // Removes the user together with their permission rows, since a
        // permission belonging to nobody would be left behind otherwise.
        Task RemoveWithPermissionsAsync(User user);

        Task SaveAsync();
    }
}
