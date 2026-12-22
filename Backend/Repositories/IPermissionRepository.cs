using Backend.Models.Entities;

namespace Backend.Repositories
{
    public interface IPermissionRepository
    {
        Task<List<UserPermission>> GetByUserAsync(int userId);

        // How many modules each user can view, as a userId -> count map.
        // The Control Unit list shows this for every user, so it is read in
        // one query instead of one per user.
        Task<Dictionary<int, int>> GetViewCountsAsync();
        Task<UserPermission?> FindAsync(int userId, string module, string action);
        Task AddAsync(UserPermission permission);
        Task SaveAsync();
    }
}
