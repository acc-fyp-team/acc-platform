using Backend.Models.DTOs;

namespace Backend.Services
{
    public interface ISupplierService
    {
        Task<List<SupplierDto>> GetAllAsync();
        Task<SupplierDto?> GetByIdAsync(int id);
        Task<SupplierResult> CreateAsync(CreateSupplierDto dto);
        Task<SupplierResult> UpdateAsync(int id, CreateSupplierDto dto);
        Task<SupplierResult> DeleteAsync(int id);
    }
}
