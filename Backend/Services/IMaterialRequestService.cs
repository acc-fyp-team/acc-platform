using Backend.Models.DTOs;

namespace Backend.Services
{
    public interface IMaterialRequestService
    {
        Task<List<MaterialRequestDto>> GetAllAsync();

        Task<MaterialRequestResult> CreateAsync(
            CreateMaterialRequestDto dto, int userId, string userName);

        Task<MaterialRequestResult> ApproveAsync(int id, int userId, string userName);

        Task<MaterialRequestResult> RejectAsync(
            int id, RejectRequestDto dto, int userId, string userName);

        // Withdrawing a request. Only the person who raised it, and only
        // while nobody has answered it.
        Task<MaterialRequestResult> CancelAsync(int id, int userId);
    }
}
