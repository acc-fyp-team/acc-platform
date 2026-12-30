namespace Backend.Models.DTOs
{
    // One request as the review screen needs it.
    public class MaterialRequestDto
    {
        public int RequestID { get; set; }

        public int MaterialID { get; set; }
        public string MaterialName { get; set; } = string.Empty;
        public string Unit { get; set; } = string.Empty;

        public decimal Quantity { get; set; }

        // How much there is right now. A pending request for more than this
        // cannot be fulfilled, and the screen says so before anyone approves it.
        public decimal AvailableStock { get; set; }

        public int? ProjectID { get; set; }
        public string ProjectTitle { get; set; } = string.Empty;
        public int? PhaseID { get; set; }
        public string? PhaseName { get; set; }

        public string? Note { get; set; }
        public string Status { get; set; } = string.Empty;

        // By id as well as by name: two people can share a name, and a
        // request belongs to exactly one account.
        public int RequestedByUserID { get; set; }
        public string RequestedByName { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }

        public string? ResolvedByName { get; set; }
        public DateTime? ResolvedAt { get; set; }
        public string? ResolveNote { get; set; }
    }

    // Raising a request. There is deliberately no stock figure here: the field
    // asks for what the work needs, and whether there is enough is the store's
    // problem to answer, not the requester's to check.
    public class CreateMaterialRequestDto
    {
        public int MaterialID { get; set; }
        public int ProjectID { get; set; }
        public int? PhaseID { get; set; }
        public decimal Quantity { get; set; }
        public string? Note { get; set; }
    }

    // Turning a request down, with the reason to send back.
    public class RejectRequestDto
    {
        public string? Note { get; set; }
    }

    public record MaterialRequestResult(
        bool Success,
        int StatusCode,
        string? Error,
        MaterialRequestDto? Data);
}
