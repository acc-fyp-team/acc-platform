using System.ComponentModel.DataAnnotations;

namespace Backend.Models.Entities
{
    // One line in the audit trail: who did what, to which record, and when.
    //
    // These rows are only ever inserted. Nothing in the application updates or
    // deletes one, there is no endpoint that could, and the database refuses
    // UPDATE and DELETE on this table outright.
    //
    // Each row also carries the hash of the row before it, so the rows form a
    // chain. Changing or removing any row leaves every later hash wrong, which
    // is what makes the trail verifiable rather than merely append-only.
    public class AuditEntry
    {
        [Key]
        public long AuditEntryID { get; set; }

        public DateTime Timestamp { get; set; } = DateTime.UtcNow;

        // Who did it. The name and role are copied in rather than read back from
        // the user, so the line still reads correctly years later, after they are
        // renamed, change role, or are removed entirely.
        public int? UserID { get; set; }

        [Required]
        [MaxLength(100)]
        public string UserName { get; set; } = string.Empty;

        [MaxLength(50)]
        public string UserRole { get; set; } = string.Empty;

        // What happened, eg Created / Updated / Deleted / Approved / SignedIn
        [Required]
        [MaxLength(30)]
        public string Action { get; set; } = string.Empty;

        // Where, eg Clients. The record it touched, and that record's name at
        // the time.
        [Required]
        [MaxLength(50)]
        public string Module { get; set; } = string.Empty;

        public int? TargetID { get; set; }

        [MaxLength(150)]
        public string TargetName { get; set; } = string.Empty;

        // One readable sentence, eg "Deleted client Ahmed Traders".
        [Required]
        [MaxLength(300)]
        public string Summary { get; set; } = string.Empty;

        // The hash of the previous row. The first row carries the genesis value.
        [Required]
        [MaxLength(64)]
        public string PreviousHash { get; set; } = string.Empty;

        // SHA-256 over this row's own fields together with PreviousHash.
        [Required]
        [MaxLength(64)]
        public string Hash { get; set; } = string.Empty;
    }
}
