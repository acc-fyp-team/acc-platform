using System.ComponentModel.DataAnnotations;

namespace Backend.Models.Entities
{
    // An action that needs approval before it runs. Today only a delete is held
    // this way: a user whose Delete permission is marked "approval needed" raises
    // one of these instead of the record being removed.
    public class PendingAction
    {
        [Key]
        public int PendingActionID { get; set; }

        // Who asked. The name and role are copied in rather than read back from
        // the user, so the request still reads correctly after they are renamed
        // or their role changes.
        [Required]
        public int RequestedByUserID { get; set; }

        [Required]
        [MaxLength(100)]
        public string RequestedByName { get; set; } = string.Empty;

        [MaxLength(50)]
        public string RequestedByRole { get; set; } = string.Empty;

        // What was asked for, eg Clients + Delete
        [Required]
        [MaxLength(50)]
        public string Module { get; set; } = string.Empty;

        [Required]
        [MaxLength(30)]
        public string Action { get; set; } = string.Empty;

        // The record it targets, eg a ClientID and that client's name
        [Required]
        public int TargetID { get; set; }

        [MaxLength(150)]
        public string TargetName { get; set; } = string.Empty;

        // Pending, Approved or Rejected
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Pending";

        // Who resolved it, and why. Kept so the decision can be traced later.
        public int? ResolvedByUserID { get; set; }

        [MaxLength(100)]
        public string? ResolvedByName { get; set; }

        [MaxLength(300)]
        public string? Reason { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? ResolvedAt { get; set; }
    }
}
