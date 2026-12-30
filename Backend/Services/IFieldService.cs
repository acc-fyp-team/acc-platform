using Backend.Models.DTOs;

namespace Backend.Services
{
    // The site engineer's own view. Every method takes the caller's user id
    // and reaches only the sites that person is placed on.
    public interface IFieldService
    {
        // The one place that decides which sites are theirs.
        Task<List<int>> GetMyProjectIdsAsync(int userId);
        Task<bool> OwnsProjectAsync(int userId, int projectId);

        Task<FieldSiteDto> GetMySiteAsync(int userId);

        // Null when the site is not theirs, which reads the same to the caller
        // as a site that does not exist.
        Task<FieldSiteInfoDto?> GetSiteInfoAsync(int userId, int projectId);

        // Attendance on their own site. Wages never come back here.
        Task<AttendanceSheetDto?> GetSheetAsync(int userId, int projectId, DateOnly? date);
        Task<(AttendanceSheetDto? Sheet, string? Error)> MarkAttendanceAsync(
            int userId, int projectId, MarkAttendanceDto dto);

        // Phases of their own site, and pushing one phase's progress from it.
        Task<List<PhaseDto>?> GetPhasesAsync(int userId, int projectId);
        Task<(List<PhaseDto>? Phases, string? Error)> UpdateProgressAsync(
            int userId, int projectId, FieldProgressDto dto);

        // Material asked for from their own site.
        Task<FieldRequestOptionsDto?> GetRequestOptionsAsync(int userId, int projectId);
        Task<(MaterialRequestDto? Request, string? Error)> CreateRequestAsync(
            int userId, string userName, int projectId, CreateMaterialRequestDto dto);
        Task<List<MaterialRequestDto>> GetMyRequestsAsync(int userId);
        Task<(MaterialRequestDto? Request, string? Error)> CancelRequestAsync(
            int userId, int requestId);
    }
}
