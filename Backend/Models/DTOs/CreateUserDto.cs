using System.ComponentModel.DataAnnotations;

namespace Backend.Models.DTOs
{
    // What the admin sends to create a user.
    // The password arrives in plain text over HTTPS and is hashed in the service
    // before anything is saved - it is never stored or returned as typed.
    public class CreateUserDto
    {
        [Required]
        [MaxLength(50)]
        public string Username { get; set; } = string.Empty;

        [Required]
        public string Password { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string Email { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string FullName { get; set; } = string.Empty;

        // Free text, not a fixed list: a company names its own roles.
        [Required]
        [MaxLength(50)]
        public string Role { get; set; } = string.Empty;

        [MaxLength(15)]
        public string? Phone { get; set; }

        [MaxLength(15)]
        public string? SecondaryPhone { get; set; }

        [MaxLength(300)]
        public string? Bio { get; set; }

        public string? ProfilePicture { get; set; }

        // Links a field user to their employee record, so Field View can tell
        // which site they belong to.
        public int? EmployeeID { get; set; }

        public bool IsActive { get; set; } = true;
    }
}
