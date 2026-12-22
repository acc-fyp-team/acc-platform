using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: the rules of the Control Unit.
    public class PermissionService : IPermissionService
    {
        private readonly IPermissionRepository _permissions;
        private readonly IUserRepository _users;

        public PermissionService(IPermissionRepository permissions, IUserRepository users)
        {
            _permissions = permissions;
            _users = users;
        }

        public async Task<List<PermissionDto>> GetUserPermissionsAsync(int userId)
        {
            var user = await _users.GetByIdAsync(userId);

            // An Admin is allowed everything and has no rows stored, so the full
            // list is built here from the catalogue. Each module contributes only
            // its own actions. Clients use this to decide which screens to show.
            if (user is not null && string.Equals(user.Role, "Admin", StringComparison.OrdinalIgnoreCase))
            {
                return (from module in PermissionCatalog.AllModules
                        from action in module.Actions
                        select new PermissionDto
                        {
                            Module = module.Key,
                            Action = action,
                            IsAllowed = true,
                            RequiresApproval = false
                        }).ToList();
            }

            var rows = await _permissions.GetByUserAsync(userId);

            return rows.Select(p => new PermissionDto
            {
                Module = p.Module,
                Action = p.Action,
                IsAllowed = p.IsAllowed,
                RequiresApproval = p.RequiresApproval
            }).ToList();
        }

        public List<PermissionCatalogGroupDto> GetCatalog() =>
            PermissionCatalog.Groups.Select(g => new PermissionCatalogGroupDto
            {
                Group = g.Name,
                Modules = g.Modules.Select(m => new PermissionCatalogModuleDto
                {
                    Key = m.Key,
                    Label = m.Label,
                    Actions = m.Actions.ToList(),
                    ApprovalActions = m.ApprovalActions.ToList()
                }).ToList()
            }).ToList();

        // Admins hold no stored rows, so they are simply absent from this map and
        // the Control Unit list leaves them out anyway.
        public Task<Dictionary<int, int>> GetModuleCountsAsync() =>
            _permissions.GetViewCountsAsync();

        public async Task<bool> HasPermissionAsync(int userId, string module, string action)
        {
            var row = await _permissions.FindAsync(userId, module, action);
            return row is not null && row.IsAllowed;
        }

        // An Admin holds no stored rows and never waits for approval, so this is
        // false for them and the caller goes straight ahead.
        public async Task<bool> RequiresApprovalAsync(int userId, string module, string action)
        {
            var row = await _permissions.FindAsync(userId, module, action);
            return row is not null && row.IsAllowed && row.RequiresApproval;
        }

        public async Task SetPermissionAsync(SetPermissionDto dto)
        {
            // Approval only means something on the actions the catalogue allows it
            // for. Anywhere else the flag is dropped, so nothing is stored that no
            // code will ever read.
            var requiresApproval = dto.RequiresApproval &&
                                   PermissionCatalog.CanRequireApproval(dto.Module, dto.Action);

            // An action that is not allowed cannot be waiting for approval either.
            if (!dto.IsAllowed) requiresApproval = false;

            var existing = await _permissions.FindAsync(dto.UserID, dto.Module, dto.Action);

            if (existing is null)
            {
                await _permissions.AddAsync(new UserPermission
                {
                    UserID = dto.UserID,
                    Module = dto.Module,
                    Action = dto.Action,
                    IsAllowed = dto.IsAllowed,
                    RequiresApproval = requiresApproval,
                    UpdatedAt = DateTime.UtcNow
                });
            }
            else
            {
                existing.IsAllowed = dto.IsAllowed;
                existing.RequiresApproval = requiresApproval;
                existing.UpdatedAt = DateTime.UtcNow;
            }

            await _permissions.SaveAsync();
        }
    }
}
