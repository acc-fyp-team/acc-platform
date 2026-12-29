using Backend.Data;
using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Repositories
{
    // Repository layer: database access only.
    public class AttendanceRepository : IAttendanceRepository
    {
        private readonly AppDbContext _db;

        public AttendanceRepository(AppDbContext db)
        {
            _db = db;
        }

        public Task<List<Project>> GetProjectsAsync() =>
            _db.Projects.OrderBy(p => p.Title).ToListAsync();

        public Task<Project?> GetProjectAsync(int projectId) =>
            _db.Projects.FirstOrDefaultAsync(p => p.ProjectID == projectId);

        public Task<List<Assignment>> GetAssignmentsAsync() =>
            _db.Assignments
               .Include(a => a.Employee)
               .ToListAsync();

        public Task<List<Assignment>> GetAssignmentsForProjectAsync(int projectId) =>
            _db.Assignments
               .Include(a => a.Employee)
               .Where(a => a.ProjectID == projectId)
               .OrderBy(a => a.Employee!.FullName)
               .ToListAsync();

        public Task<List<Attendance>> GetForAssignmentsAsync(IEnumerable<int> assignmentIds) =>
            _db.Attendances
               .Where(a => assignmentIds.Contains(a.AssignmentID))
               .OrderBy(a => a.Date)
               .ToListAsync();

        public Task<List<Attendance>> GetForDateAsync(
            IEnumerable<int> assignmentIds, DateOnly date) =>
            _db.Attendances
               .Where(a => assignmentIds.Contains(a.AssignmentID) && a.Date == date)
               .ToListAsync();

        public Task<bool> ExistsForAssignmentAsync(int assignmentId) =>
            _db.Attendances.AnyAsync(a => a.AssignmentID == assignmentId);

        public async Task AddAsync(Attendance attendance) =>
            await _db.Attendances.AddAsync(attendance);

        public Task SaveAsync() => _db.SaveChangesAsync();
    }
}
