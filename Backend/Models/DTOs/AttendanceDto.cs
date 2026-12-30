namespace Backend.Models.DTOs
{
    // One project as it appears on the attendance screen's picker.
    public class AttendanceProjectCardDto
    {
        public int ProjectID { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Location { get; set; }
        public string Status { get; set; } = string.Empty;

        // Whoever is placed on this project as site incharge. Blank when
        // nobody has been.
        public string SiteIncharge { get; set; } = "Not assigned";

        // How many people are placed on it today. With none, there is nobody
        // to mark and the card says so.
        public int WorkersCount { get; set; }
    }

    // The whole sheet for one project on one date.
    public class AttendanceSheetDto
    {
        public int ProjectID { get; set; }
        public string ProjectTitle { get; set; } = string.Empty;
        public string? Location { get; set; }
        public string Status { get; set; } = string.Empty;
        public string SiteIncharge { get; set; } = "Not assigned";

        public DateOnly Date { get; set; }

        // A finished or cancelled project is read only: what was recorded
        // still shows, but nothing new can be marked on it.
        public bool IsReadOnly { get; set; }

        // False when the viewer may not see wages. Every wage on the sheet is
        // then zero rather than hidden by the screen, so a figure they may not
        // see never reaches the browser at all.
        public bool ShowWages { get; set; } = true;

        // Split the way a site actually works: staff on a monthly salary, and
        // workers paid for the days they turn up.
        public List<AttendanceWorkerDto> MonthlyStaff { get; set; } = [];
        public List<AttendanceWorkerDto> DailyWorkers { get; set; } = [];

        // For this date, counted over the people actually on site that day.
        public int PresentCount { get; set; }
        public int AbsentCount { get; set; }
        public int UnmarkedCount { get; set; }
    }

    // One row on the sheet: an assignment, its terms, and its attendance.
    public class AttendanceWorkerDto
    {
        public int AssignmentID { get; set; }
        public int EmployeeID { get; set; }
        public string EmployeeName { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public string WageType { get; set; } = string.Empty;
        public decimal WageAmount { get; set; }

        public DateOnly StartDate { get; set; }
        public DateOnly? EndDate { get; set; }

        // Whether the chosen date falls inside this placement. If it does not,
        // the row is still shown but cannot be marked: the placement had not
        // begun yet, or was already over.
        public bool OnSiteThisDate { get; set; }

        // For the chosen date: Present, Absent, or null when not marked.
        public string? Status { get; set; }
        public string? Note { get; set; }

        // Every day of the placement so far. This is what makes a record
        // checkable: a month of attendance can be read at a glance, and a day
        // that was never marked is visibly different from one marked absent.
        public List<AttendanceDayDto> Timeline { get; set; } = [];
    }

    // One day in a worker's timeline.
    public class AttendanceDayDto
    {
        public DateOnly Date { get; set; }

        // Present, Absent, or null when the day was never marked.
        public string? Status { get; set; }
    }

    // Saving one project's attendance for one date. Only the rows that were
    // actually marked are sent; each is inserted or updated in place.
    public class MarkAttendanceDto
    {
        public DateOnly Date { get; set; }
        public List<AttendanceEntryDto> Entries { get; set; } = [];
    }

    public class AttendanceEntryDto
    {
        public int AssignmentID { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? Note { get; set; }
    }

    public record AttendanceResult(
        bool Success,
        int StatusCode,
        string? Error,
        AttendanceSheetDto? Data);
}
