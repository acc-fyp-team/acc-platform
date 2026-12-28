using System.ComponentModel.DataAnnotations;

namespace Backend.Models.DTOs
{
    public class MaterialDto
    {
        public int MaterialID { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string Unit { get; set; } = string.Empty;
        public int LowStockThreshold { get; set; }
        public string Status { get; set; } = string.Empty;

        // What came in minus what went out. Worked out on every read, never
        // stored, so it cannot drift from the transactions behind it.
        public decimal CurrentStock { get; set; }

        // At or below the threshold, and a threshold was actually set.
        public bool IsLowStock { get; set; }

        // Out of stock is worth its own flag: it stops work, where running low
        // only warns.
        public bool IsOutOfStock { get; set; }

        // The last price paid, which is what someone restocking wants offered
        // back to them as the default.
        public decimal LastRate { get; set; }

        // What the stock on hand cost, per unit: everything bought, less the
        // cost already charged out to projects, divided by what is left. A
        // price change therefore only moves the cost of the units bought at
        // that price, instead of rewriting the lot.
        public decimal AvgCost { get; set; }

        // What the stock on hand is worth at that cost.
        public decimal StockValue { get; set; }

        public DateTime? LastMovement { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class MaterialTransactionDto
    {
        public int TransactionID { get; set; }
        public int MaterialID { get; set; }
        public string MaterialName { get; set; } = string.Empty;
        public string Unit { get; set; } = string.Empty;
        public string Type { get; set; } = string.Empty;
        public decimal Quantity { get; set; }
        public decimal Rate { get; set; }
        public decimal Amount { get; set; }
        public int? ProjectID { get; set; }
        public string? ProjectName { get; set; }
        public int? PhaseID { get; set; }
        public int? SupplierID { get; set; }
        public string? SupplierName { get; set; }
        public string? Note { get; set; }
        public bool IsCancelled { get; set; }
        public string RecordedByName { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
    }

    // Used for both create and update.
    public class CreateMaterialDto
    {
        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [Required]
        [MaxLength(50)]
        public string Category { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string Unit { get; set; } = string.Empty;

        [Range(0, int.MaxValue)]
        public int LowStockThreshold { get; set; }

        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Active";
    }

    public class RestockDto
    {
        // Who delivered it. Optional, because stock is sometimes taken in
        // before the supplier record exists.
        public int? SupplierID { get; set; }

        [Range(0.01, 99999999.99)]
        public decimal Quantity { get; set; }

        [Range(0, 99999999.99)]
        public decimal Rate { get; set; }

        [MaxLength(255)]
        public string? Note { get; set; }
    }

    public class IssueDto
    {
        [Range(0.01, 99999999.99)]
        public decimal Quantity { get; set; }

        // Where the stock is going. An issue without a project is stock that
        // has vanished, so this is required.
        [Required]
        public int ProjectID { get; set; }

        // Optional: which phase of that project used it.
        public int? PhaseID { get; set; }

        [MaxLength(255)]
        public string? Note { get; set; }
    }

    // The projects stock can be issued to, and their phases.
    public class StockTargetDto
    {
        public int ProjectID { get; set; }
        public string Title { get; set; } = string.Empty;
        public List<StockPhaseDto> Phases { get; set; } = new();
    }

    public class StockPhaseDto
    {
        public int PhaseID { get; set; }
        public string Name { get; set; } = string.Empty;
    }
}
