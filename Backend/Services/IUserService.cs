using Backend.Models.DTOs;

namespace Backend.Services
{
    // The service answers with this instead of throwing, so the controller can
    // turn one object into an HTTP response without knowing any of the rules.
    public record UserResult(bool Success, int StatusCode, string? Error, UserDto? Data);

    public interface IUserService
    {
        Task<List<UserDto>> GetAllAsync();
        Task<UserDto?> GetByIdAsync(int id);
        Task<UserResult> CreateAsync(CreateUserDto dto);
        Task<UserResult> UpdateAsync(int id, UpdateUserDto dto, int currentUserId);
        Task<UserResult> DeleteAsync(int id, int currentUserId);
    }
}
