using System.ComponentModel.DataAnnotations;

namespace Backend.Models.DTOs
{
    // One approval request as the client sees it.
    public class PendingActionDto
    {
        public int PendingActionID { get; set; }
        public int RequestedByUserID { get; set; }
        public string RequestedByName { get; set; } = string.Empty;
        public string RequestedByRole { get; set; } = string.Empty;
        public string Module { get; set; } = string.Empty;
        public string Action { get; set; } = string.Empty;
        public int TargetID { get; set; }
        public string TargetName { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string? ResolvedByName { get; set; }
        public string? Reason { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? ResolvedAt { get; set; }
    }

    // Sent when someone approves or rejects a request.
    public class ResolvePendingActionDto
    {
        // Approved or Rejected
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = string.Empty;

        // Optional note shown to the person who asked
        [MaxLength(300)]
        public string? Reason { get; set; }
    }
}
