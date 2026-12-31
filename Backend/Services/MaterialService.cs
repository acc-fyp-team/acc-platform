using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services
{
    // Service layer: all the rules about materials and stock live here.
    public class MaterialService : IMaterialService
    {
        private const string Restock = "Restock";
        private const string Issue = "Issue";

        private static readonly string[] Statuses = ["Active", "Inactive"];

        // A rate above this is a typing mistake, not a price.
        private const decimal MaxRate = 1_000_000_000m;

        private readonly IMaterialRepository _materials;
        private readonly ISupplierRepository _suppliers;

        public MaterialService(IMaterialRepository materials, ISupplierRepository suppliers)
        {
            _materials = materials;
            _suppliers = suppliers;
        }

        public async Task<List<MaterialDto>> GetAllAsync()
        {
            var materials = await _materials.GetAllAsync();

            // Short of stock first, then running low, then the rest: the list
            // should open on whatever needs ordering.
            return materials
                .Select(ToDto)
                .OrderByDescending(m => m.IsOutOfStock)
                .ThenByDescending(m => m.IsLowStock)
                .ThenBy(m => m.Name)
                .ToList();
        }

        public async Task<MaterialDto?> GetByIdAsync(int id)
        {
            var material = await _materials.GetByIdAsync(id);
            return material is null ? null : ToDto(material);
        }

        public async Task<List<MaterialTransactionDto>> GetHistoryAsync(int materialId)
        {
            var rows = await _materials.GetHistoryAsync(materialId);
            return rows.Select(ToTransactionDto).ToList();
        }

        public async Task<List<StockTargetDto>> GetStockTargetsAsync()
        {
            var projects = await _materials.GetOpenProjectsAsync();

            return projects.Select(p => new StockTargetDto
            {
                ProjectID = p.ProjectID,
                Title = p.Title,
                Phases = p.Phases
                    .OrderBy(ph => ph.OrderNo)
                    .Select(ph => new StockPhaseDto { PhaseID = ph.PhaseID, Name = ph.Name })
                    .ToList()
            }).ToList();
        }

        public async Task<MaterialResult> CreateAsync(CreateMaterialDto dto)
        {
            var error = await ValidateAsync(dto, null);
            if (error is not null)
                return new MaterialResult(false, 400, error, null);

            var material = new Material
            {
                Name = dto.Name.Trim(),
                Category = dto.Category.Trim(),
                Unit = dto.Unit.Trim(),
                LowStockThreshold = dto.LowStockThreshold,
                Status = dto.Status,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            await _materials.AddAsync(material);
            await _materials.SaveAsync();

            return new MaterialResult(true, 201, null, ToDto(material));
        }

        public async Task<MaterialResult> UpdateAsync(int id, CreateMaterialDto dto)
        {
            var material = await _materials.GetByIdAsync(id);
            if (material is null)
                return new MaterialResult(false, 404, "Material not found.", null);

            var error = await ValidateAsync(dto, id);
            if (error is not null)
                return new MaterialResult(false, 400, error, null);

            // The unit is not editable once stock has moved. Every past
            // quantity was counted in the old unit, and changing it here would
            // silently reinterpret all of them.
            var unit = dto.Unit.Trim();
            if (!string.Equals(unit, material.Unit, StringComparison.OrdinalIgnoreCase) &&
                material.Transactions.Any())
                return new MaterialResult(false, 400,
                    $"The unit cannot be changed once stock has moved. Every past entry is counted in {material.Unit}.",
                    null);

            material.Name = dto.Name.Trim();
            material.Category = dto.Category.Trim();
            material.Unit = unit;
            material.LowStockThreshold = dto.LowStockThreshold;
            material.Status = dto.Status;
            material.UpdatedAt = DateTime.UtcNow;

            await _materials.SaveAsync();

            return new MaterialResult(true, 200, null, ToDto(material));
        }

        public async Task<MaterialResult> DeleteAsync(int id)
        {
            var material = await _materials.GetByIdAsync(id);
            if (material is null)
                return new MaterialResult(false, 404, "Material not found.", null);

            // Deleting would take the history of every movement with it, and
            // that history is what the stock figures rest on.
            if (material.Transactions.Any())
                return new MaterialResult(false, 400,
                    "This material has stock movements and cannot be deleted. Mark it inactive instead.",
                    null);

            _materials.Remove(material);

            try
            {
                await _materials.SaveAsync();
            }
            catch (DbUpdateException)
            {
                // The database refuses to leave a purchase order line pointing
                // at nothing. The order is the record of what was asked for,
                // so the material stays and is marked inactive instead.
                return new MaterialResult(false, 400,
                    "This material is on a purchase order and cannot be deleted. " +
                    "Mark it inactive instead.", null);
            }

            return new MaterialResult(true, 200, null, null);
        }

        public async Task<MaterialResult> RestockAsync(int id, RestockDto dto, int userId, string userName)
        {
            var material = await _materials.GetByIdAsync(id);
            if (material is null)
                return new MaterialResult(false, 404, "Material not found.", null);

            if (dto.Quantity <= 0)
                return new MaterialResult(false, 400, "Enter how much came in.", null);

            if (dto.Rate < 0)
                return new MaterialResult(false, 400, "The rate cannot be negative.", null);

            // An extra zero in the rate would pass straight into the average
            // cost and the value of the whole stock, so there is a ceiling.
            if (dto.Rate > MaxRate)
                return new MaterialResult(false, 400,
                    $"The rate looks wrong. Enter a rate under {MaxRate:N0}.", null);

            // A delivery can be recorded without naming a supplier, but a
            // supplier that is named has to exist and still be in use.
            Supplier? supplier = null;
            if (dto.SupplierID is { } supplierId)
            {
                supplier = await _suppliers.GetByIdAsync(supplierId);
                if (supplier is null)
                    return new MaterialResult(false, 400, "That supplier does not exist.", null);

                if (!string.Equals(supplier.Status, "Active", StringComparison.OrdinalIgnoreCase))
                    return new MaterialResult(false, 400,
                        $"{supplier.Name} is not in use any more.", null);
            }

            var transaction = new MaterialTransaction
            {
                MaterialID = id,
                Type = Restock,
                Quantity = dto.Quantity,
                Rate = dto.Rate,
                SupplierID = supplier?.SupplierID,
                SupplierName = supplier?.Name,
                Note = Clean(dto.Note),
                CreatedAt = DateTime.UtcNow,
                RecordedByUserID = userId,
                RecordedByName = userName
            };

            await _materials.AddTransactionAsync(transaction);
            await _materials.SaveAsync();

            return new MaterialResult(true, 200, null, await GetByIdAsync(id));
        }

        public async Task<MaterialResult> IssueAsync(int id, IssueDto dto, int userId, string userName)
        {
            var material = await _materials.GetByIdAsync(id);
            if (material is null)
                return new MaterialResult(false, 404, "Material not found.", null);

            if (dto.Quantity <= 0)
                return new MaterialResult(false, 400, "Enter how much went out.", null);

            var available = StockOf(material);
            if (dto.Quantity > available)
                return new MaterialResult(false, 400,
                    $"Only {Trim(available)} {material.Unit} in stock.", null);

            // The project has to be one stock can still go to, and the phase
            // has to belong to it.
            var targets = await _materials.GetOpenProjectsAsync();
            var project = targets.FirstOrDefault(p => p.ProjectID == dto.ProjectID);

            if (project is null)
                return new MaterialResult(false, 400,
                    "Choose a project that is still running.", null);

            if (dto.PhaseID is { } phaseId && project.Phases.All(p => p.PhaseID != phaseId))
                return new MaterialResult(false, 400,
                    "That phase does not belong to the project you chose.", null);

            // What the project is charged is the average cost of the stock on
            // hand at this moment, rounded to the paisa. Locking it to the
            // movement means a later delivery at a new price never rewrites
            // what an earlier project was charged.
            var costAtIssue = Math.Round(AvgCostOf(material), 2);

            var transaction = new MaterialTransaction
            {
                MaterialID = id,
                Type = Issue,
                Quantity = dto.Quantity,
                Rate = costAtIssue,
                ProjectID = project.ProjectID,
                ProjectName = project.Title,
                PhaseID = dto.PhaseID,
                Note = Clean(dto.Note),
                CreatedAt = DateTime.UtcNow,
                RecordedByUserID = userId,
                RecordedByName = userName
            };

            await _materials.AddTransactionAsync(transaction);
            await _materials.SaveAsync();

            return new MaterialResult(true, 200, null, await GetByIdAsync(id));
        }

        public async Task<MaterialResult> CancelTransactionAsync(int transactionId)
        {
            var transaction = await _materials.GetTransactionAsync(transactionId);
            if (transaction is null)
                return new MaterialResult(false, 404, "Movement not found.", null);

            if (transaction.IsCancelled)
                return new MaterialResult(false, 400, "This movement is already cancelled.", null);

            var material = await _materials.GetByIdAsync(transaction.MaterialID);
            if (material is null)
                return new MaterialResult(false, 404, "Material not found.", null);

            // Cancelling a restock takes that stock back out. If some of it has
            // already gone to a project, there is not enough to take back, and
            // the stock would go negative. The issues have to go first.
            if (transaction.Type == Restock)
            {
                var available = StockOf(material);
                if (transaction.Quantity > available)
                    return new MaterialResult(false, 400,
                        $"Only {Trim(available)} {material.Unit} left of this delivery; "
                        + "cancel the issues that used it first.", null);
            }

            transaction.IsCancelled = true;
            await _materials.SaveAsync();

            return new MaterialResult(true, 200, null, await GetByIdAsync(transaction.MaterialID));
        }

        // ----------------------------------------------------------- helpers

        private async Task<string?> ValidateAsync(CreateMaterialDto dto, int? excludeId)
        {
            var name = dto.Name?.Trim() ?? string.Empty;

            if (name.Length == 0) return "A name is required.";
            if (string.IsNullOrWhiteSpace(dto.Unit)) return "A unit is required.";
            if (string.IsNullOrWhiteSpace(dto.Category)) return "A category is required.";

            if (!Statuses.Contains(dto.Status))
                return "Status must be Active or Inactive.";

            if (dto.LowStockThreshold < 0)
                return "The low stock level cannot be negative.";

            // Two rows for the same material would split its stock in two.
            if (await _materials.NameExistsAsync(name, excludeId))
                return "A material with this name already exists.";

            return null;
        }

        // What came in, less what went out. Cancelled movements count for
        // nothing.
        private static decimal StockOf(Material material) =>
            material.Transactions
                .Where(t => !t.IsCancelled)
                .Sum(t => t.Type == Restock ? t.Quantity : -t.Quantity);

        // What was spent buying this material, and what of that has already
        // been charged out to projects. Cancelled movements count for nothing.
        private static decimal InvestedIn(Material material) =>
            material.Transactions
                .Where(t => !t.IsCancelled && t.Type == Restock)
                .Sum(t => t.Quantity * t.Rate);

        private static decimal IssuedCostOf(Material material) =>
            material.Transactions
                .Where(t => !t.IsCancelled && t.Type == Issue)
                .Sum(t => t.Quantity * t.Rate);

        // What the stock on hand cost. Never below zero: rounding each issue to
        // the paisa can charge out a few paisa more than was put in, and a
        // negative value on screen would be nonsense.
        private static decimal StockValueOf(Material material) =>
            StockOf(material) > 0
                ? Math.Max(0m, InvestedIn(material) - IssuedCostOf(material))
                : 0m;

        // The moving average: that value spread over the units left. With no
        // stock there is nothing to average, so it is zero rather than the last
        // price paid.
        private static decimal AvgCostOf(Material material)
        {
            var stock = StockOf(material);
            return stock > 0 ? StockValueOf(material) / stock : 0m;
        }

        private static decimal LastRateOf(Material material) =>
            material.Transactions
                .Where(t => !t.IsCancelled && t.Type == Restock)
                .OrderByDescending(t => t.TransactionID)
                .Select(t => t.Rate)
                .FirstOrDefault();

        private static string Trim(decimal value) =>
            value == Math.Floor(value) ? ((long)value).ToString() : value.ToString("0.##");

        private static string? Clean(string? text) =>
            string.IsNullOrWhiteSpace(text) ? null : text.Trim();

        private static MaterialDto ToDto(Material m)
        {
            var stock = StockOf(m);
            var live = m.Transactions.Where(t => !t.IsCancelled).ToList();

            return new MaterialDto
            {
                MaterialID = m.MaterialID,
                Name = m.Name,
                Category = m.Category,
                Unit = m.Unit,
                LowStockThreshold = m.LowStockThreshold,
                Status = m.Status,
                CurrentStock = stock,

                // A threshold of zero means nobody set one, so nothing is
                // flagged. Running out is flagged either way.
                IsLowStock = m.LowStockThreshold > 0 && stock <= m.LowStockThreshold && stock > 0,
                IsOutOfStock = stock <= 0,

                LastRate = LastRateOf(m),
                AvgCost = AvgCostOf(m),
                StockValue = StockValueOf(m),
                LastMovement = live.Count == 0 ? null : live.Max(t => t.CreatedAt),
                CreatedAt = m.CreatedAt,
                UpdatedAt = m.UpdatedAt
            };
        }

        private static MaterialTransactionDto ToTransactionDto(MaterialTransaction t) => new()
        {
            TransactionID = t.TransactionID,
            MaterialID = t.MaterialID,
            MaterialName = t.Material?.Name ?? string.Empty,
            Unit = t.Material?.Unit ?? string.Empty,
            Type = t.Type,
            Quantity = t.Quantity,
            Rate = t.Rate,
            Amount = t.Quantity * t.Rate,
            ProjectID = t.ProjectID,
            ProjectName = t.ProjectName,
            PhaseID = t.PhaseID,
            SupplierID = t.SupplierID,
            SupplierName = t.SupplierName,
            Note = t.Note,
            IsCancelled = t.IsCancelled,
            RecordedByName = t.RecordedByName,
            CreatedAt = t.CreatedAt
        };
    }
}
