using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: the rules about suppliers live here.
    public class SupplierService : ISupplierService
    {
        private const string Restock = "Restock";
        private static readonly string[] Statuses = ["Active", "Inactive"];

        private readonly ISupplierRepository _repository;

        public SupplierService(ISupplierRepository repository)
        {
            _repository = repository;
        }

        public async Task<List<SupplierDto>> GetAllAsync() =>
            (await _repository.GetAllAsync()).Select(ToDto).ToList();

        public async Task<SupplierDto?> GetByIdAsync(int id)
        {
            var supplier = await _repository.GetByIdAsync(id);
            return supplier is null ? null : ToDto(supplier);
        }

        public async Task<SupplierResult> CreateAsync(CreateSupplierDto dto)
        {
            var error = await ValidateAsync(dto, null);
            if (error is not null)
                return new SupplierResult(false, 400, error, null);

            var supplier = new Supplier
            {
                Name = dto.Name.Trim(),
                ContactPerson = Clean(dto.ContactPerson),
                Phone = dto.Phone.Trim(),
                SecondaryPhone = Clean(dto.SecondaryPhone),
                Email = Clean(dto.Email),
                Address = Clean(dto.Address),
                City = Clean(dto.City),
                Supplies = Clean(dto.Supplies),
                Status = dto.Status,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            await _repository.AddAsync(supplier);
            await _repository.SaveAsync();

            return new SupplierResult(true, 201, null, ToDto(supplier));
        }

        public async Task<SupplierResult> UpdateAsync(int id, CreateSupplierDto dto)
        {
            var supplier = await _repository.GetByIdAsync(id);
            if (supplier is null)
                return new SupplierResult(false, 404, "Supplier not found.", null);

            var error = await ValidateAsync(dto, id);
            if (error is not null)
                return new SupplierResult(false, 400, error, null);

            supplier.Name = dto.Name.Trim();
            supplier.ContactPerson = Clean(dto.ContactPerson);
            supplier.Phone = dto.Phone.Trim();
            supplier.SecondaryPhone = Clean(dto.SecondaryPhone);
            supplier.Email = Clean(dto.Email);
            supplier.Address = Clean(dto.Address);
            supplier.City = Clean(dto.City);
            supplier.Supplies = Clean(dto.Supplies);
            supplier.Status = dto.Status;
            supplier.UpdatedAt = DateTime.UtcNow;

            await _repository.SaveAsync();

            return new SupplierResult(true, 200, null, ToDto(supplier));
        }

        public async Task<SupplierResult> DeleteAsync(int id)
        {
            var supplier = await _repository.GetByIdAsync(id);
            if (supplier is null)
                return new SupplierResult(false, 404, "Supplier not found.", null);

            // A supplier who has delivered is part of what the company has
            // spent. Removing him would leave those purchases with nobody
            // behind them, so he is kept and set Inactive instead.
            if (supplier.Deliveries.Any(d => !d.IsCancelled))
                return new SupplierResult(false, 400,
                    "This supplier has deliveries on record, so it cannot be deleted. " +
                    "Set it to Inactive instead.", null);

            _repository.Remove(supplier);
            await _repository.SaveAsync();

            return new SupplierResult(true, 200, null, ToDto(supplier));
        }

        // ----------------------------------------------------------- helpers

        private async Task<string?> ValidateAsync(CreateSupplierDto dto, int? exceptId)
        {
            if (string.IsNullOrWhiteSpace(dto.Name))
                return "Enter the supplier's name.";

            if (string.IsNullOrWhiteSpace(dto.Phone))
                return "Enter a phone number.";

            if (!Statuses.Contains(dto.Status))
                return "Status must be Active or Inactive.";

            if (await _repository.NameExistsAsync(dto.Name.Trim(), exceptId))
                return "A supplier with this name already exists.";

            return null;
        }

        private static string? Clean(string? text) =>
            string.IsNullOrWhiteSpace(text) ? null : text.Trim();

        private static SupplierDto ToDto(Supplier s)
        {
            var delivered = s.Deliveries.Where(d => !d.IsCancelled && d.Type == Restock).ToList();

            return new SupplierDto
            {
                SupplierID = s.SupplierID,
                Name = s.Name,
                ContactPerson = s.ContactPerson,
                Phone = s.Phone,
                SecondaryPhone = s.SecondaryPhone,
                Email = s.Email,
                Address = s.Address,
                City = s.City,
                Supplies = s.Supplies,
                Status = s.Status,
                TotalPurchased = delivered.Sum(d => d.Quantity * d.Rate),
                DeliveryCount = delivered.Count,
                LastDelivery = delivered.Count == 0
                    ? null
                    : delivered.Max(d => d.CreatedAt),
                CreatedAt = s.CreatedAt,
                UpdatedAt = s.UpdatedAt
            };
        }
    }
}
