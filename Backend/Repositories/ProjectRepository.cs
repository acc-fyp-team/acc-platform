using Backend.Data;
using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Repositories
{
    // Repository layer: database access only.
    public class ProjectRepository : IProjectRepository
    {
        private readonly AppDbContext _db;

        public ProjectRepository(AppDbContext db)
        {
            _db = db;
        }

        // Phases come back in the order the work happens in, so the service can
        // name the current phase without sorting them again.
        public Task<List<Project>> GetAllAsync() =>
            _db.Projects
               .Include(p => p.Client)
               .Include(p => p.Phases.OrderBy(ph => ph.OrderNo))
               .OrderByDescending(p => p.ProjectID)
               .ToListAsync();

        public Task<Project?> GetByIdAsync(int id) =>
            _db.Projects
               .Include(p => p.Client)
               .Include(p => p.Phases.OrderBy(ph => ph.OrderNo))
               .FirstOrDefaultAsync(p => p.ProjectID == id);

        public async Task AddAsync(Project project) => await _db.Projects.AddAsync(project);

        // Phases go with it: the relationship is set to cascade, so removing the
        // project removes them too.
        public void Remove(Project project) => _db.Projects.Remove(project);

        public Task<ProjectPhase?> GetPhaseAsync(int phaseId) =>
            _db.ProjectPhases.FirstOrDefaultAsync(p => p.PhaseID == phaseId);

        public Task<List<ProjectPhase>> GetPhasesAsync(int projectId) =>
            _db.ProjectPhases
               .Where(p => p.ProjectID == projectId)
               .OrderBy(p => p.OrderNo)
               .ToListAsync();

        public async Task AddPhaseAsync(ProjectPhase phase) =>
            await _db.ProjectPhases.AddAsync(phase);

        public void RemovePhase(ProjectPhase phase) => _db.ProjectPhases.Remove(phase);

        public async Task<int> NextPhaseOrderAsync(int projectId)
        {
            // MaxAsync would throw on a project with no phases yet, so the order
            // numbers are selected first and the highest taken from those.
            var orders = await _db.ProjectPhases
                .Where(p => p.ProjectID == projectId)
                .Select(p => p.OrderNo)
                .ToListAsync();

            return orders.Count == 0 ? 1 : orders.Max() + 1;
        }

        public Task SaveAsync() => _db.SaveChangesAsync();
    }
}
