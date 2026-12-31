namespace Backend.Models.DTOs
{
    public class PurchaseOrderDto
    {
        public int PurchaseOrderID { get; set; }
        public string PONumber { get; set; } = string.Empty;

        public int? SupplierID { get; set; }
        public string SupplierName { get; set; } = string.Empty;

        public DateOnly OrderDate { get; set; }
        public DateOnly? ExpectedDate { get; set; }

        public string Status { get; set; } = string.Empty;
        public string? Notes { get; set; }

        public List<PurchaseOrderItemDto> Items { get; set; } = [];

        // Worked out from the lines on every read, never stored. A stored
        // total is a second version of the truth waiting to drift from the
        // first.
        public decimal Total { get; set; }
        public int ItemCount { get; set; }

        // What can be done to it now, worked out on the server so the screen
        // and the rules cannot disagree about it.
        public bool CanEdit { get; set; }
        public bool CanSend { get; set; }
        public bool CanReceive { get; set; }
        public bool CanCancel { get; set; }

        public string CreatedByName { get; set; } = string.Empty;
        public DateTime? ReceivedAt { get; set; }
        public string? ReceivedByName { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class PurchaseOrderItemDto
    {
        public int ItemID { get; set; }
        public int MaterialID { get; set; }
        public string MaterialName { get; set; } = string.Empty;
        public string Unit { get; set; } = string.Empty;
        public decimal Quantity { get; set; }
        public decimal Rate { get; set; }

        // Quantity times rate. Sent so the screen never multiplies anything
        // itself and then rounds it differently.
        public decimal LineTotal { get; set; }
    }

    public class CreatePurchaseOrderDto
    {
        public int SupplierID { get; set; }
        public DateOnly OrderDate { get; set; }
        public DateOnly? ExpectedDate { get; set; }
        public string? Notes { get; set; }
        public List<CreatePurchaseOrderItemDto> Items { get; set; } = [];
    }

    public class CreatePurchaseOrderItemDto
    {
        public int MaterialID { get; set; }
        public decimal Quantity { get; set; }
        public decimal Rate { get; set; }
    }

    public record PurchaseOrderResult(
        bool Success,
        int StatusCode,
        string? Error,
        PurchaseOrderDto? Data);
}
