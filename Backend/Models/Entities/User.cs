using System.ComponentModel.DataAnnotations;

namespace Backend.Models.Entities
{
    // A user who can sign in (Users table).
    public class User
    {
        [Key]
        public int UserID { get; set; }

        [Required]
        [MaxLength(50)]
        public string Username { get; set; } = string.Empty;

        // Hashed password, never the plain text
        [Required]
        [MaxLength(255)]
        public string PasswordHash { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string Email { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string FullName { get; set; } = string.Empty;

        // Role name set by the admin, eg Admin, Manager, SiteEngineer
        [Required]
        [MaxLength(50)]
        public string Role { get; set; } = string.Empty;

        [MaxLength(15)]
        public string? Phone { get; set; }

        [MaxLength(15)]
        public string? SecondaryPhone { get; set; }

        [MaxLength(300)]
        public string? Bio { get; set; }

        // Profile picture stored as a Base64 string
        public string? ProfilePicture { get; set; }

        // Optional link to an employee record (for field staff like site engineers)
        public int? EmployeeID { get; set; }

        public bool IsActive { get; set; } = true;

        // Wrong passwords since the last successful sign-in. Cleared on a
        // successful sign-in, on an unlock, and on a password reset.
        public int FailedLoginAttempts { get; set; }

        // While this is set and still in the future, sign-in is refused
        // without even looking at the password.
        public DateTime? LockedUntil { get; set; }

        public DateTime? LastLogin { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
