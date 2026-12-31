using Backend.Models.DTOs;

namespace Backend.Services
{
    public interface IPurchaseOrderService
    {
        Task<List<PurchaseOrderDto>> GetAllAsync();
        Task<PurchaseOrderDto?> GetByIdAsync(int id);

        Task<PurchaseOrderResult> CreateAsync(
            CreatePurchaseOrderDto dto, int userId, string userName);
        Task<PurchaseOrderResult> UpdateAsync(int id, CreatePurchaseOrderDto dto);

        Task<PurchaseOrderResult> SendAsync(int id);

        // The only thing here that moves stock.
        Task<PurchaseOrderResult> ReceiveAsync(int id, int userId, string userName);

        Task<PurchaseOrderResult> CancelAsync(int id);
        Task<PurchaseOrderResult> DeleteAsync(int id);
    }
}
