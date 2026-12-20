namespace Backend.Models.DTOs
{
    // The Control Unit screen reads the module list from the API rather than
    // keeping its own copy, so the list the screen draws and the list the server
    // checks against can never drift apart.
    public class PermissionCatalogModuleDto
    {
        public string Key { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
        public List<string> Actions { get; set; } = new();
        public List<string> ApprovalActions { get; set; } = new();
    }

    public class PermissionCatalogGroupDto
    {
        public string Group { get; set; } = string.Empty;
        public List<PermissionCatalogModuleDto> Modules { get; set; } = new();
    }
}
