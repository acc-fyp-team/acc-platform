using Backend.Models.DTOs;

namespace Backend.Services
{
    // The service answers with this instead of throwing, so the controller can
    // turn one object into an HTTP response without knowing any of the rules.
    public record UserResult(bool Success, int StatusCode, string? Error, UserDto? Data);

    // A reset carries the new password, which is the one moment it exists in
    // readable form. It is not stored and cannot be fetched again.
    public record PasswordResetResult(
        bool Success, int StatusCode, string? Error, string? TemporaryPassword, UserDto? User);

    public interface IUserService
    {
        Task<List<UserDto>> GetAllAsync();
        Task<UserDto?> GetByIdAsync(int id);
        Task<UserResult> CreateAsync(CreateUserDto dto);
        Task<UserResult> UpdateAsync(int id, UpdateUserDto dto, int currentUserId);
        Task<UserResult> DeleteAsync(int id, int currentUserId);

        // Gives the account a fresh password and returns it once, for an admin
        // to pass on. Also clears any lockout.
        Task<PasswordResetResult> ResetPasswordAsync(int id);

        // Lets a locked account sign in again without waiting it out.
        Task<UserResult> UnlockAsync(int id);
    }
}
