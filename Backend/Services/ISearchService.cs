using Backend.Models.DTOs;

namespace Backend.Services
{
    public interface ISearchService
    {
        // Searches only the modules this user may view. An administrator is
        // allowed everywhere by their role, which is why that is passed in
        // rather than looked up: admins hold no permission rows of their own.
        Task<SearchResponseDto> SearchAsync(string? query, int userId, bool isAdmin);
    }
}
