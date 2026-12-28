namespace Backend.Models.DTOs
{
    public class AssignmentDto
    {
        public int AssignmentID { get; set; }

        public int EmployeeID { get; set; }
        public string EmployeeName { get; set; } = string.Empty;

        public int ProjectID { get; set; }
        public string ProjectTitle { get; set; } = string.Empty;

        public string Role { get; set; } = string.Empty;
        public string WageType { get; set; } = string.Empty;
        public decimal WageAmount { get; set; }

        public DateOnly StartDate { get; set; }
        public DateOnly? EndDate { get; set; }

        public string Status { get; set; } = string.Empty;
        public string? Notes { get; set; }

        public DateTime CreatedAt { get; set; }
    }

    public class CreateAssignmentDto
    {
        public int EmployeeID { get; set; }
        public int ProjectID { get; set; }

        // Left blank, the employee's current designation is used.
        public string? Role { get; set; }

        public string WageType { get; set; } = "Daily";
        public decimal WageAmount { get; set; }

        public DateOnly StartDate { get; set; }
        public DateOnly? EndDate { get; set; }

        public string Status { get; set; } = "Active";
        public string? Notes { get; set; }
    }

    // The people and projects an assignment can be made against, for the form.
    public class AssignmentOptionsDto
    {
        public List<AssignmentPersonDto> Employees { get; set; } = [];
        public List<AssignmentProjectDto> Projects { get; set; } = [];
    }

    public class AssignmentPersonDto
    {
        public int EmployeeID { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string Designation { get; set; } = string.Empty;
    }

    public class AssignmentProjectDto
    {
        public int ProjectID { get; set; }
        public string Title { get; set; } = string.Empty;
    }

    public record AssignmentResult(
        bool Success,
        int StatusCode,
        string? Error,
        AssignmentDto? Data);
}
