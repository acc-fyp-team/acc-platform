namespace Backend.Models.DTOs
{
    // One audit line as the client sees it. The hashes are included so the
    // screen can show that the chain was checked, not just claim it.
    public class AuditEntryDto
    {
        public long AuditEntryID { get; set; }
        public DateTime Timestamp { get; set; }
        public int? UserID { get; set; }
        public string UserName { get; set; } = string.Empty;
        public string UserRole { get; set; } = string.Empty;
        public string Action { get; set; } = string.Empty;
        public string Module { get; set; } = string.Empty;
        public int? TargetID { get; set; }
        public string TargetName { get; set; } = string.Empty;
        public string Summary { get; set; } = string.Empty;
        public string Hash { get; set; } = string.Empty;
        public string PreviousHash { get; set; } = string.Empty;
    }

    // The result of walking the whole chain and recomputing every hash.
    public class AuditVerificationDto
    {
        // True when every row's hash matches what its contents produce and every
        // row points at the one before it.
        public bool Intact { get; set; }

        public int Checked { get; set; }

        // The first row that did not match, when the chain is broken.
        public long? BrokenAtID { get; set; }

        public string Message { get; set; } = string.Empty;
    }
}
