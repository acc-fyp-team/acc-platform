using Backend.Models.DTOs;

namespace Backend.Services
{
    public record MaterialResult(bool Success, int StatusCode, string? Error, MaterialDto? Data);

    public interface IMaterialService
    {
        Task<List<MaterialDto>> GetAllAsync();
        Task<MaterialDto?> GetByIdAsync(int id);
        Task<List<MaterialTransactionDto>> GetHistoryAsync(int materialId);

        // The projects stock can be issued to, each with its phases.
        Task<List<StockTargetDto>> GetStockTargetsAsync();

        Task<MaterialResult> CreateAsync(CreateMaterialDto dto);
        Task<MaterialResult> UpdateAsync(int id, CreateMaterialDto dto);
        Task<MaterialResult> DeleteAsync(int id);

        // Stock only ever moves through these. Nothing sets it directly.
        Task<MaterialResult> RestockAsync(int id, RestockDto dto, int userId, string userName);
        Task<MaterialResult> IssueAsync(int id, IssueDto dto, int userId, string userName);

        // A movement recorded by mistake is cancelled, not removed.
        Task<MaterialResult> CancelTransactionAsync(int transactionId);
    }
}
