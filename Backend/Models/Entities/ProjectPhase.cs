using System.ComponentModel.DataAnnotations;

namespace Backend.Models.Entities
{
    // One stage of a project, eg Foundation, Grey Structure, Finishing.
    //
    // A project's overall progress is not stored anywhere: it is worked out from
    // these. That way the two can never disagree, which they would the first
    // time somebody updated a phase and the project row was missed.
    public class ProjectPhase
    {
        [Key]
        public int PhaseID { get; set; }

        [Required]
        public int ProjectID { get; set; }
        public Project? Project { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        // The order phases are shown in, which is the order the work happens in.
        public int OrderNo { get; set; }

        // Pending, In Progress or Completed. Kept in step with Progress: a phase
        // at 100 is Completed, and a Completed phase is at 100.
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Pending";

        // How far along, 0 to 100.
        public int Progress { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? UpdatedAt { get; set; }
    }
}
