using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore.Storage;

namespace Backend.Repositories
{
    public interface IPendingActionRepository
    {
        Task<List<PendingAction>> GetAllAsync();
        Task<PendingAction?> GetByIdAsync(int id);

        // True when this record already has a request waiting, so the same delete
        // cannot be asked for twice.
        Task<bool> HasPendingAsync(string module, int targetId);

        Task<int> GetPendingCountAsync();
        Task AddAsync(PendingAction action);
        Task<bool> DeleteAsync(int id);

        // Clears the whole list in one statement and answers how many went, so
        // the audit entry can say it.
        Task<int> DeleteAllAsync();
        Task SaveAsync();

        // Approving a request both removes the record and marks the request
        // resolved. Those are two saves, so they are wrapped in one transaction:
        // either both happen or neither does.
        Task<IDbContextTransaction> BeginTransactionAsync();
    }
}
