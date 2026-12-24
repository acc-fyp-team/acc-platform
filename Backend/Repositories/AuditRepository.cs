using Backend.Data;
using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Backend.Repositories
{
    // Repository layer: database access only.
    public class AuditRepository : IAuditRepository
    {
        // Any constant works; it only has to be the same everywhere so that all
        // appends queue behind the same lock.
        private const long AppendLockKey = 727_001;

        private readonly AppDbContext _db;

        public AuditRepository(AppDbContext db)
        {
            _db = db;
        }

        public Task<AuditEntry?> GetLastAsync() =>
            _db.AuditEntries
               .OrderByDescending(a => a.AuditEntryID)
               .FirstOrDefaultAsync();

        public Task<List<AuditEntry>> SearchAsync(
            string? module,
            string? action,
            DateTime? from,
            DateTime? to,
            int limit)
        {
            var query = _db.AuditEntries.AsQueryable();

            if (!string.IsNullOrWhiteSpace(module))
                query = query.Where(a => a.Module == module);

            if (!string.IsNullOrWhiteSpace(action))
                query = query.Where(a => a.Action == action);

            if (from.HasValue)
                query = query.Where(a => a.Timestamp >= from.Value);

            // The caller passes a date; everything on that day should count, so
            // the comparison runs to the start of the next day.
            if (to.HasValue)
                query = query.Where(a => a.Timestamp < to.Value);

            return query
                .OrderByDescending(a => a.AuditEntryID)
                .Take(limit)
                .ToListAsync();
        }

        public Task<List<AuditEntry>> GetChainAsync() =>
            _db.AuditEntries
               .OrderBy(a => a.AuditEntryID)
               .ToListAsync();

        public Task<int> CountAsync() => _db.AuditEntries.CountAsync();

        public async Task AddAsync(AuditEntry entry) =>
            await _db.AuditEntries.AddAsync(entry);

        public Task SaveAsync() => _db.SaveChangesAsync();

        public Task AcquireAppendLockAsync() =>
            _db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock({AppendLockKey})");

        public bool HasActiveTransaction => _db.Database.CurrentTransaction is not null;

        public Task<IDbContextTransaction> BeginTransactionAsync() =>
            _db.Database.BeginTransactionAsync();
    }
}
