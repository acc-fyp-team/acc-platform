using Backend.Data;
using Backend.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Backend.Repositories
{
    // Repository layer: database access only.
    //
    // One method per module. Each runs its own query with its own limit, so a
    // search never loads a whole table to filter it in memory, and a module the
    // caller cannot view is simply never asked for.
    public class SearchRepository : ISearchRepository
    {
        private readonly AppDbContext _db;

        public SearchRepository(AppDbContext db)
        {
            _db = db;
        }

        public Task<List<SearchHitDto>> ClientsAsync(string q, int take) =>
            _db.Clients
               .Where(c => c.FullName.ToLower().Contains(q)
                        || (c.Phone != null && c.Phone.Contains(q))
                        || (c.City != null && c.City.ToLower().Contains(q)))
               .OrderBy(c => c.FullName)
               .Take(take)
               .Select(c => new SearchHitDto
               {
                   Module = "Clients",
                   ID = c.ClientID,
                   Title = c.FullName,
                   Subtitle = c.City == null ? c.ClientType : c.ClientType + " \u00b7 " + c.City,
                   Url = "/clients"
               })
               .ToListAsync();

        public Task<List<SearchHitDto>> EmployeesAsync(string q, int take) =>
            _db.Employees
               .Where(e => e.FullName.ToLower().Contains(q)
                        || e.Designation.ToLower().Contains(q)
                        || (e.Phone != null && e.Phone.Contains(q))
                        || (e.City != null && e.City.ToLower().Contains(q)))
               .OrderBy(e => e.FullName)
               .Take(take)
               .Select(e => new SearchHitDto
               {
                   Module = "Employees",
                   ID = e.EmployeeID,
                   Title = e.FullName,
                   Subtitle = e.Designation,
                   Url = "/employees"
               })
               .ToListAsync();

        public Task<List<SearchHitDto>> ProjectsAsync(string q, int take) =>
            _db.Projects
               .Where(p => p.Title.ToLower().Contains(q)
                        || (p.Location != null && p.Location.ToLower().Contains(q))
                        || p.ProjectType.ToLower().Contains(q))
               .OrderBy(p => p.Title)
               .Take(take)
               .Select(p => new SearchHitDto
               {
                   Module = "Projects",
                   ID = p.ProjectID,
                   Title = p.Title,
                   Subtitle = p.Location == null ? p.Status : p.Status + " \u00b7 " + p.Location,
                   // Projects are the one module with a page of their own.
                   Url = "/projects/" + p.ProjectID
               })
               .ToListAsync();

        public Task<List<SearchHitDto>> MaterialsAsync(string q, int take) =>
            _db.Materials
               .Where(m => m.Name.ToLower().Contains(q)
                        || m.Category.ToLower().Contains(q)
                        || m.Unit.ToLower().Contains(q))
               .OrderBy(m => m.Name)
               .Take(take)
               .Select(m => new SearchHitDto
               {
                   Module = "Materials",
                   ID = m.MaterialID,
                   Title = m.Name,
                   Subtitle = m.Category,
                   Url = "/materials"
               })
               .ToListAsync();

        public Task<List<SearchHitDto>> SuppliersAsync(string q, int take) =>
            _db.Suppliers
               .Where(s => s.Name.ToLower().Contains(q)
                        || (s.ContactPerson != null && s.ContactPerson.ToLower().Contains(q))
                        || (s.Supplies != null && s.Supplies.ToLower().Contains(q))
                        || (s.City != null && s.City.ToLower().Contains(q)))
               .OrderBy(s => s.Name)
               .Take(take)
               .Select(s => new SearchHitDto
               {
                   Module = "Suppliers",
                   ID = s.SupplierID,
                   Title = s.Name,
                   Subtitle = s.Supplies ?? s.City,
                   Url = "/suppliers"
               })
               .ToListAsync();

        public Task<List<SearchHitDto>> AssignmentsAsync(string q, int take) =>
            _db.Assignments
               .Where(a => (a.Employee != null && a.Employee.FullName.ToLower().Contains(q))
                        || (a.Project != null && a.Project.Title.ToLower().Contains(q))
                        || a.Role.ToLower().Contains(q))
               .OrderBy(a => a.Status == "Active" ? 0 : 1)
               .ThenByDescending(a => a.StartDate)
               .Take(take)
               .Select(a => new SearchHitDto
               {
                   Module = "Assignments",
                   ID = a.AssignmentID,
                   Title = (a.Employee == null ? "" : a.Employee.FullName) + " \u2014 " + a.Role,
                   Subtitle = a.Project == null ? a.Status : a.Project.Title + " \u00b7 " + a.Status,
                   Url = "/assignments"
               })
               .ToListAsync();

        public Task<List<SearchHitDto>> UsersAsync(string q, int take) =>
            _db.Users
               .Where(u => u.Username.ToLower().Contains(q)
                        || u.FullName.ToLower().Contains(q)
                        || (u.Email != null && u.Email.ToLower().Contains(q)))
               .OrderBy(u => u.FullName)
               .Take(take)
               .Select(u => new SearchHitDto
               {
                   Module = "Users",
                   ID = u.UserID,
                   Title = u.FullName,
                   Subtitle = u.Username + " \u00b7 " + u.Role,
                   Url = "/users"
               })
               .ToListAsync();
    }
}
