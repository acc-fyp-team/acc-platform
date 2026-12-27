using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models.Entities
{
    // A request from the field for material to be issued to a project.
    //
    // The request is only ever raised; it is not the stock moving. Approving it
    // is what issues the stock, and that is recorded as a movement of its own on
    // the material. So this row is the ask and its answer, never the figure.
    public class MaterialRequest
    {
        [Key]
        public int RequestID { get; set; }

        [Required]
        public int MaterialID { get; set; }
        public Material? Material { get; set; }

        // The project and phase the material is wanted for.
        public int? ProjectID { get; set; }
        public Project? Project { get; set; }

        // The project's name as it was when the request was raised, so an old
        // request still reads correctly if the project is renamed or removed.
        [MaxLength(100)]
        public string ProjectTitle { get; set; } = string.Empty;

        public int? PhaseID { get; set; }
        public ProjectPhase? Phase { get; set; }

        [MaxLength(100)]
        public string? PhaseName { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal Quantity { get; set; }

        // Why it is needed, in the requester's own words.
        [MaxLength(255)]
        public string? Note { get; set; }

        // Pending, Approved or Rejected.
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Pending";

        // Who raised it, copied in so the line still reads correctly later.
        public int RequestedByUserID { get; set; }

        [MaxLength(100)]
        public string RequestedByName { get; set; } = string.Empty;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Who answered it, when, and why if it was turned down.
        public int? ResolvedByUserID { get; set; }

        [MaxLength(100)]
        public string? ResolvedByName { get; set; }

        public DateTime? ResolvedAt { get; set; }

        [MaxLength(255)]
        public string? ResolveNote { get; set; }
    }
}
