using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models.Entities
{
    // One person placed on one project, on agreed terms (the Assignments table).
    //
    // This is what attendance and pay hang off: a worker is marked present
    // against an assignment, not against a project, because the wage that the
    // day is worth is on the assignment.
    public class Assignment
    {
        [Key]
        public int AssignmentID { get; set; }

        [Required]
        public int EmployeeID { get; set; }
        public Employee? Employee { get; set; }

        [Required]
        public int ProjectID { get; set; }
        public Project? Project { get; set; }

        // What the person does on this project, taken from their designation
        // when the assignment is made. It is a copy on purpose: changing a
        // designation later should not rewrite what they were placed as.
        [Required]
        [MaxLength(50)]
        public string Role { get; set; } = string.Empty;

        // Daily, Monthly or Contract.
        [Required]
        [MaxLength(20)]
        public string WageType { get; set; } = "Daily";

        [Column(TypeName = "decimal(18,2)")]
        public decimal WageAmount { get; set; }

        // Calendar dates with no time, so there is no timezone confusion.
        public DateOnly StartDate { get; set; }
        public DateOnly? EndDate { get; set; }

        // Active or Completed.
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Active";

        [MaxLength(255)]
        public string? Notes { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
