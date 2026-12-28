using Backend.Models.DTOs;

namespace Backend.Services
{
    public interface IAssignmentService
    {
        Task<List<AssignmentDto>> GetAllAsync();
        Task<AssignmentDto?> GetByIdAsync(int id);
        Task<AssignmentOptionsDto> GetOptionsAsync();
        Task<AssignmentResult> CreateAsync(CreateAssignmentDto dto);
        Task<AssignmentResult> UpdateAsync(int id, CreateAssignmentDto dto);
        Task<AssignmentResult> EndAsync(int id);
        Task<AssignmentResult> DeleteAsync(int id);
    }
}
