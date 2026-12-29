namespace Backend.Models.DTOs
{
    // One thing found by a search.
    public class SearchHitDto
    {
        public string Module { get; set; } = string.Empty;
        public int ID { get; set; }
        public string Title { get; set; } = string.Empty;

        // The line under the title, so two people with the same name can be
        // told apart without opening either.
        public string? Subtitle { get; set; }

        // Where clicking it goes.
        public string Url { get; set; } = string.Empty;
    }

    // Hits from one module, kept together so the results read by section.
    public class SearchGroupDto
    {
        public string Module { get; set; } = string.Empty;

        // What the module is called on screen.
        public string Label { get; set; } = string.Empty;

        public List<SearchHitDto> Hits { get; set; } = [];
    }

    public class SearchResponseDto
    {
        public string Query { get; set; } = string.Empty;
        public int Total { get; set; }
        public List<SearchGroupDto> Groups { get; set; } = [];

        // Modules this user cannot view were not searched at all. Naming them
        // would leak what exists, so only the count is reported, and only so
        // the screen can say the search was narrower than it looks.
        public int ModulesSkipped { get; set; }
    }
}
