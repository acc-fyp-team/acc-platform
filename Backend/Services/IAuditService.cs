using Backend.Models.DTOs;

namespace Backend.Services
{
    public interface IAuditService
    {
        // Appends one line. Called from inside the operation being recorded, so
        // that a change and its audit line are written together: when the caller
        // already has a transaction open this joins it, and a failure here takes
        // the change down with it. There can be no change without its record.
        Task RecordAsync(
            string action,
            string module,
            string summary,
            int? userId,
            string userName,
            string userRole,
            int? targetId = null,
            string targetName = "");

        Task<List<AuditEntryDto>> SearchAsync(
            string? module,
            string? action,
            DateTime? from,
            DateTime? to,
            int limit);

        // Walks every row and recomputes its hash, to show the trail has not
        // been altered.
        Task<AuditVerificationDto> VerifyAsync();
    }
}
