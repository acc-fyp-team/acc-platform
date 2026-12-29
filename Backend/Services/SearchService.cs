using Backend.Models.DTOs;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: the rules about searching live here.
    //
    // The whole point of this service is that a search can never return
    // something the person is not allowed to open. A module is asked for only
    // after their View permission on it has been checked, so a name they may
    // not see is not filtered out of the results, it is never fetched.
    public class SearchService : ISearchService
    {
        // Per module, so one crowded module cannot push every other one off
        // the list.
        private const int PerModule = 5;

        // A single letter matches almost everything and tells the person
        // nothing, so a search starts at two.
        private const int MinimumQuery = 2;

        private readonly ISearchRepository _search;
        private readonly IPermissionService _permissions;

        public SearchService(ISearchRepository search, IPermissionService permissions)
        {
            _search = search;
            _permissions = permissions;
        }

        public async Task<SearchResponseDto> SearchAsync(string? query, int userId, bool isAdmin)
        {
            var q = (query ?? string.Empty).Trim();

            if (q.Length < MinimumQuery)
                return new SearchResponseDto { Query = q };

            // The repository compares against lowercased columns.
            var needle = q.ToLowerInvariant();

            // Module, what it is called on screen, and how to search it.
            var modules = new (string Module, string Label, Func<Task<List<SearchHitDto>>> Run)[]
            {
                ("Projects",    "Projects",          () => _search.ProjectsAsync(needle, PerModule)),
                ("Clients",     "Clients",           () => _search.ClientsAsync(needle, PerModule)),
                ("Employees",   "Employees",         () => _search.EmployeesAsync(needle, PerModule)),
                ("Materials",   "Materials",         () => _search.MaterialsAsync(needle, PerModule)),
                ("Suppliers",   "Suppliers",         () => _search.SuppliersAsync(needle, PerModule)),
                ("Assignments", "Worker assignments",() => _search.AssignmentsAsync(needle, PerModule)),
                ("Users",       "Users",             () => _search.UsersAsync(needle, PerModule)),
            };

            var response = new SearchResponseDto { Query = q };

            foreach (var (module, label, run) in modules)
            {
                // An administrator is allowed by role and holds no permission
                // rows, so asking the permission table about them would answer
                // no to everything.
                if (!isAdmin && !await _permissions.HasPermissionAsync(userId, module, "View"))
                {
                    response.ModulesSkipped++;
                    continue;
                }

                var hits = await run();
                if (hits.Count == 0) continue;

                response.Groups.Add(new SearchGroupDto
                {
                    Module = module,
                    Label = label,
                    Hits = hits
                });

                response.Total += hits.Count;
            }

            return response;
        }
    }
}
