using Backend.Models.DTOs;

namespace Backend.Services
{
    // The outcome of an approval operation: whether it worked, which HTTP status
    // to return, and the message if it failed.
    public record ApprovalResult(bool Success, int StatusCode, string? Error);

    public interface IPendingActionService
    {
        Task<List<PendingActionDto>> GetAllAsync();
        Task<int> GetPendingCountAsync();

        // Raised by a module's own delete endpoint once it has read the record,
        // so the request carries the item's name and not just its id.
        Task<ApprovalResult> CreateAsync(
            string module,
            string action,
            int targetId,
            string targetName,
            int requestedByUserId,
            string requestedByName,
            string requestedByRole);

        // Approve or reject. On approval the delete itself is carried out here.
        Task<ApprovalResult> ResolveAsync(
            int id,
            ResolvePendingActionDto dto,
            int resolverUserId,
            string resolverName,
            string resolverRole);

        Task<bool> DeleteAsync(int id);

        // Clears the list. Returns how many were removed and how many of those
        // were still waiting on a decision.
        Task<(int Removed, int WerePending)> DeleteAllAsync(
            int userId,
            string userName,
            string userRole);
    }
}
