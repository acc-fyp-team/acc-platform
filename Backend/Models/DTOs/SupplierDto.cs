namespace Backend.Models.DTOs
{
    public class SupplierDto
    {
        public int SupplierID { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? ContactPerson { get; set; }
        public string Phone { get; set; } = string.Empty;
        public string? SecondaryPhone { get; set; }
        public string? Email { get; set; }
        public string? Address { get; set; }
        public string? City { get; set; }
        public string? Supplies { get; set; }
        public string Status { get; set; } = string.Empty;

        // Worked out from the deliveries recorded against this supplier, not
        // stored. Cancelled ones count for nothing.
        public decimal TotalPurchased { get; set; }
        public int DeliveryCount { get; set; }
        public DateTime? LastDelivery { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class CreateSupplierDto
    {
        public string Name { get; set; } = string.Empty;
        public string? ContactPerson { get; set; }
        public string Phone { get; set; } = string.Empty;
        public string? SecondaryPhone { get; set; }
        public string? Email { get; set; }
        public string? Address { get; set; }
        public string? City { get; set; }
        public string? Supplies { get; set; }
        public string Status { get; set; } = "Active";
    }

    public record SupplierResult(
        bool Success,
        int StatusCode,
        string? Error,
        SupplierDto? Data);
}
