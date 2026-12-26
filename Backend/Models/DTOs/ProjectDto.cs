using System.ComponentModel.DataAnnotations;

namespace Backend.Models.DTOs
{
    // What the API sends back for a project.
    public class ProjectDto
    {
        public int ProjectID { get; set; }
        public string Title { get; set; } = string.Empty;
        public int ClientID { get; set; }

        // Filled in from the client record so a list does not need a second
        // request to put a name next to each project.
        public string ClientName { get; set; } = string.Empty;

        public string ProjectType { get; set; } = string.Empty;
        public string AreaSize { get; set; } = string.Empty;
        public string Location { get; set; } = string.Empty;
        public string? Description { get; set; }
        public DateOnly? StartDate { get; set; }
        public DateOnly? ExpectedEndDate { get; set; }
        public decimal Budget { get; set; }
        public string Status { get; set; } = string.Empty;

        // Worked out from the phases, never stored. No phases means nothing has
        // been planned yet, which reads as zero.
        public int Progress { get; set; }

        public int PhaseCount { get; set; }
        public int CompletedPhases { get; set; }

        // The phase the work is on now, so a list can say where a project stands
        // without opening it.
        public string? CurrentPhase { get; set; }

        public List<PhaseDto> Phases { get; set; } = new();

        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class PhaseDto
    {
        public int PhaseID { get; set; }
        public int ProjectID { get; set; }
        public string Name { get; set; } = string.Empty;
        public int OrderNo { get; set; }
        public string Status { get; set; } = string.Empty;
        public int Progress { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
    }

    // Used for both create and update: the same fields are editable either way.
    public class CreateProjectDto
    {
        [Required]
        [MaxLength(100)]
        public string Title { get; set; } = string.Empty;

        [Required]
        public int ClientID { get; set; }

        [Required]
        [MaxLength(50)]
        public string ProjectType { get; set; } = string.Empty;

        [Required]
        [MaxLength(50)]
        public string AreaSize { get; set; } = string.Empty;

        [Required]
        [MaxLength(255)]
        public string Location { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }

        public DateOnly? StartDate { get; set; }
        public DateOnly? ExpectedEndDate { get; set; }

        [Range(0, 9999999999999999.99)]
        public decimal Budget { get; set; }
    }

    public class UpdateProjectStatusDto
    {
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = string.Empty;
    }

    public class CreatePhaseDto
    {
        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;
    }

    public class UpdatePhaseDto
    {
        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = string.Empty;

        [Range(0, 100)]
        public int Progress { get; set; }
    }

    // The phase ids in the order they should now appear.
    public class ReorderPhasesDto
    {
        [Required]
        public List<int> PhaseIDs { get; set; } = new();
    }
}
