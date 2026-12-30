namespace Backend.Models.DTOs
{
    // What a site engineer sees when they open the portal.
    public class FieldSiteDto
    {
        // False when this account is not tied to an employee at all. Without
        // that link there is no way to know which site is theirs, and the
        // screen says so instead of showing an empty page.
        public bool IsFieldUser { get; set; }

        public string EmployeeName { get; set; } = string.Empty;
        public string Designation { get; set; } = string.Empty;

        // Only the sites they are placed on today.
        public List<FieldProjectCardDto> Sites { get; set; } = [];
    }

    // One of the engineer's own sites, as it reads today.
    public class FieldProjectCardDto
    {
        public int ProjectID { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Location { get; set; }
        public string Status { get; set; } = string.Empty;
        public int Progress { get; set; }
        public string? CurrentPhase { get; set; }

        // Today's attendance at a glance, so the first thing they see is what
        // still needs doing.
        public int WorkersOnSite { get; set; }
        public int PresentToday { get; set; }
        public int UnmarkedToday { get; set; }

        // Their own requests for this site that are still waiting.
        public int PendingRequests { get; set; }
    }

    // What a request can be raised against on this site.
    public class FieldRequestOptionsDto
    {
        public List<FieldMaterialDto> Materials { get; set; } = [];
        public List<FieldPhaseDto> Phases { get; set; } = [];
    }

    public class FieldMaterialDto
    {
        public int MaterialID { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Unit { get; set; } = string.Empty;
    }

    public class FieldPhaseDto
    {
        public int PhaseID { get; set; }
        public string Name { get; set; } = string.Empty;
    }

    // One phase's progress, pushed from the site.
    public class FieldProgressDto
    {
        public int PhaseID { get; set; }
        public int Progress { get; set; }
    }

    // The site's details for the engineer. Deliberately without money: no
    // budget, no cost, no client terms. What they need is what is being built
    // and where, not what it is worth.
    public class FieldSiteInfoDto
    {
        public int ProjectID { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Location { get; set; }
        public string ProjectType { get; set; } = string.Empty;
        public string AreaSize { get; set; } = string.Empty;
        public string? Description { get; set; }
        public DateOnly? StartDate { get; set; }
        public DateOnly? ExpectedEndDate { get; set; }
        public string Status { get; set; } = string.Empty;
        public int Progress { get; set; }
        public List<PhaseDto> Phases { get; set; } = [];
    }
}
