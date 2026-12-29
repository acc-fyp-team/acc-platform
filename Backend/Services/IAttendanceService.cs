using Backend.Models.DTOs;

namespace Backend.Services
{
    public interface IAttendanceService
    {
        Task<List<AttendanceProjectCardDto>> GetProjectCardsAsync();

        // showWages is decided by the caller from their own permissions. When
        // false every wage on the sheet is zero, so a figure this viewer may
        // not see never leaves the server.
        Task<AttendanceResult> GetSheetAsync(int projectId, DateOnly? date, bool showWages);

        Task<AttendanceResult> SaveAsync(int projectId, MarkAttendanceDto dto, bool showWages);
    }
}
