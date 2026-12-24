using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore.Storage;

namespace Backend.Repositories
{
    // Note what is missing here: there is no update and no delete. The audit
    // table is only ever appended to, so the repository offers no way to change
    // a row even by mistake.
    public interface IAuditRepository
    {
        Task<AuditEntry?> GetLastAsync();

        // Newest first, for the screen. Any filter left null is ignored.
        Task<List<AuditEntry>> SearchAsync(
            string? module,
            string? action,
            DateTime? from,
            DateTime? to,
            int limit);

        // Oldest first, for walking and rechecking the chain.
        Task<List<AuditEntry>> GetChainAsync();

        Task<int> CountAsync();
        Task AddAsync(AuditEntry entry);
        Task SaveAsync();

        // Two appends at the same moment could otherwise read the same last row
        // and both point at it, splitting the chain. This takes a lock that is
        // held until the surrounding transaction ends, so appends queue up.
        Task AcquireAppendLockAsync();

        bool HasActiveTransaction { get; }
        Task<IDbContextTransaction> BeginTransactionAsync();
    }
}
