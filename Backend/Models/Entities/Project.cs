using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models.Entities
{
    // A construction project taken on for a client.
    public class Project
    {
        [Key]
        public int ProjectID { get; set; }

        [Required]
        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;

        [Required]
        public int ClientID { get; set; }

        // Lets the client's name be loaded with the project instead of fetching
        // every client separately to put a name on each row.
        public Client? Client { get; set; }

        // What is being built, eg House, Plaza, Renovation
        [Required]
        [MaxLength(50)]
        public string ProjectType { get; set; } = string.Empty;

        // Kept as text because sites are measured in whatever unit the client
        // uses: "10 Marla", "1 Kanal", "2400 sq ft".
        [Required]
        [MaxLength(50)]
        public string AreaSize { get; set; } = string.Empty;

        [Required]
        [MaxLength(255)]
        public string Location { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }

        // DateOnly, not DateTime: these are calendar days, and the matching
        // Postgres type carries no time zone to get them wrong by.
        public DateOnly? StartDate { get; set; }
        public DateOnly? ExpectedEndDate { get; set; }

        // decimal, not double: this is money, and money must not drift.
        [Column(TypeName = "decimal(18,2)")]
        public decimal Budget { get; set; }

        // In Progress, On Hold, Completed or Cancelled.
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "In Progress";

        public ICollection<ProjectPhase> Phases { get; set; } = new List<ProjectPhase>();

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
