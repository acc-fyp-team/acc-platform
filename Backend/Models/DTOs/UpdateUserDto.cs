using System.ComponentModel.DataAnnotations;

namespace Backend.Models.DTOs
{
    // What the admin sends to edit a user.
    // There is no password field. Changing a password is a separate, audited
    // action (S2-4), so it cannot happen quietly inside an ordinary edit.
    public class UpdateUserDto
    {
        [Required]
        [MaxLength(50)]
        public string Username { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string Email { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string FullName { get; set; } = string.Empty;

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

        public int? EmployeeID { get; set; }

        public bool IsActive { get; set; } = true;
    }
}
