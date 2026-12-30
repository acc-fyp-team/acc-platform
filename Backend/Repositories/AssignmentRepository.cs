using Backend.Data;
using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Repositories
{
    // Repository layer: database access only.
    public class AssignmentRepository : IAssignmentRepository
    {
        private readonly AppDbContext _db;

        public AssignmentRepository(AppDbContext db)
        {
            _db = db;
        }

        // Active placements first, then the most recent: the screen should open
        // on who is working now.
        public Task<List<Assignment>> GetAllAsync() =>
            _db.Assignments
               .Include(a => a.Employee)
               .Include(a => a.Project)
               .OrderBy(a => a.Status == "Active" ? 0 : 1)
               .ThenByDescending(a => a.StartDate)
               .ThenByDescending(a => a.AssignmentID)
               .ToListAsync();

        public Task<Assignment?> GetByIdAsync(int id) =>
            _db.Assignments
               .Include(a => a.Employee)
               .Include(a => a.Project)
               .FirstOrDefaultAsync(a => a.AssignmentID == id);

        public Task<List<Assignment>> GetByEmployeeAsync(int employeeId) =>
            _db.Assignments
               .Where(a => a.EmployeeID == employeeId)
               .ToListAsync();

        public Task<List<Assignment>> GetByProjectAsync(int projectId) =>
            _db.Assignments
               .Where(a => a.ProjectID == projectId)
               .ToListAsync();

        public async Task AddAsync(Assignment assignment) =>
            await _db.Assignments.AddAsync(assignment);

        public void Remove(Assignment assignment) =>
            _db.Assignments.Remove(assignment);

        public Task SaveAsync() => _db.SaveChangesAsync();
    }
}
