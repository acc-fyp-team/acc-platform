namespace Backend.Models.DTOs
{
    // What the API sends back for a user.
    // There is no PasswordHash here, and that is the whole point of having a DTO:
    // the entity carries it, this does not, so it can never reach the browser.
    public class UserDto
    {
        public int UserID { get; set; }
        public string Username { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public string? Phone { get; set; }
        public string? SecondaryPhone { get; set; }
        public string? Bio { get; set; }
        public string? ProfilePicture { get; set; }
        public int? EmployeeID { get; set; }
        public bool IsActive { get; set; }
        // Set while the account is shut after too many failed attempts. The
        // screen compares it with the current time to show a locked badge.
        public DateTime? LockedUntil { get; set; }
        public DateTime? LastLogin { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
