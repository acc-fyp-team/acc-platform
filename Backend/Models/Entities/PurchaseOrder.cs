using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models.Entities
{
    // An order placed with a supplier for material (the PurchaseOrders table).
    //
    // It is the paperwork, not the stock. Nothing moves until the order is
    // received, and receiving it is what brings the material in, at the rates
    // agreed here and against the supplier it was placed with.
    public class PurchaseOrder
    {
        [Key]
        public int PurchaseOrderID { get; set; }

        // What people call it on the phone. Taken from the id once the row
        // exists, so two orders can never end up sharing a number.
        [Required]
        [MaxLength(20)]
        public string PONumber { get; set; } = string.Empty;

        // The supplier may be removed later; the name stays so an old order
        // still reads correctly.
        public int? SupplierID { get; set; }
        public Supplier? Supplier { get; set; }

        [MaxLength(100)]
        public string SupplierName { get; set; } = string.Empty;

        public DateOnly OrderDate { get; set; }
        public DateOnly? ExpectedDate { get; set; }

        // Draft, Sent, Received or Cancelled.
        //
        // Draft exists because an order is written before it is placed, and
        // because a draft is what can be prepared for someone else to check.
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Draft";

        [MaxLength(255)]
        public string? Notes { get; set; }

        public int CreatedByUserID { get; set; }

        [MaxLength(100)]
        public string CreatedByName { get; set; } = string.Empty;

        // Filled in when the material actually arrives.
        public DateTime? ReceivedAt { get; set; }

        [MaxLength(100)]
        public string? ReceivedByName { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        public ICollection<PurchaseOrderItem> Items { get; set; } = new List<PurchaseOrderItem>();
    }

    // One line of an order: how much of what, at what rate.
    //
    // There is no line total and no order total stored anywhere. Both are
    // worked out from the quantity and the rate whenever they are read, so a
    // figure on screen can never disagree with the lines behind it.
    public class PurchaseOrderItem
    {
        [Key]
        public int ItemID { get; set; }

        [Required]
        public int PurchaseOrderID { get; set; }
        public PurchaseOrder? PurchaseOrder { get; set; }

        [Required]
        public int MaterialID { get; set; }
        public Material? Material { get; set; }

        // Copied at the time of ordering: a material can be renamed, and the
        // order should still say what was ordered.
        [MaxLength(100)]
        public string MaterialName { get; set; } = string.Empty;

        [MaxLength(20)]
        public string Unit { get; set; } = string.Empty;

        [Column(TypeName = "decimal(18,2)")]
        public decimal Quantity { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal Rate { get; set; }
    }
}
