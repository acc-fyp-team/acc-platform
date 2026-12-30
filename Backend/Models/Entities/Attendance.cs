using System.ComponentModel.DataAnnotations;

namespace Backend.Models.Entities
{
    // One attendance record, per assignment, per day (the Attendance table).
    //
    // It hangs off the assignment rather than the employee on purpose. One
    // person can hold several assignments at once, on different projects and
    // at different wages, and each has to be counted on its own. Tying
    // attendance to the person would make a day ambiguous the moment they
    // worked on two sites.
    public class Attendance
    {
        [Key]
        public int AttendanceID { get; set; }

        [Required]
        public int AssignmentID { get; set; }
        public Assignment? Assignment { get; set; }

        // The calendar day this record is for. No time part: a day is a day,
        // and a timezone has no business deciding whose attendance it was.
        public DateOnly Date { get; set; }

        // Present or Absent. A day with no record at all is "not marked",
        // which is a different thing from being marked absent.
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = string.Empty;

        [MaxLength(255)]
        public string? Note { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
