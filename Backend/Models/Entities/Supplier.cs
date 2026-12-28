using System.ComponentModel.DataAnnotations;

namespace Backend.Models.Entities
{
    // A supplier the company buys material from (the Suppliers table).
    //
    // A supplier is not just an address book entry: every restock records who
    // it came from, so what has been bought from each one is worked out from
    // those deliveries rather than kept as a running total here.
    public class Supplier
    {
        [Key]
        public int SupplierID { get; set; }

        // The business name. Unique, so the same supplier cannot be entered
        // twice and have his purchases split across two rows.
        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        // Who is actually spoken to there.
        [MaxLength(50)]
        public string? ContactPerson { get; set; }

        [Required]
        [MaxLength(15)]
        public string Phone { get; set; } = string.Empty;

        [MaxLength(15)]
        public string? SecondaryPhone { get; set; }

        [MaxLength(100)]
        public string? Email { get; set; }

        [MaxLength(255)]
        public string? Address { get; set; }

        [MaxLength(50)]
        public string? City { get; set; }

        // What they supply, in the company's own words, eg "Cement, Steel".
        [MaxLength(100)]
        public string? Supplies { get; set; }

        // Active or Inactive. A supplier who has delivered is never deleted,
        // only set Inactive, so the purchase record stays whole.
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Active";

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        // Every restock recorded against this supplier.
        public ICollection<MaterialTransaction> Deliveries { get; set; } = new List<MaterialTransaction>();
    }
}
