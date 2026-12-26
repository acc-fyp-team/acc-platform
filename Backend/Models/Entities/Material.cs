using System.ComponentModel.DataAnnotations;

namespace Backend.Models.Entities
{
    // A material the company keeps in stock: cement, steel, bricks.
    //
    // Note what is not here: how much of it there is. Stock is not a column.
    // It is the sum of what came in minus what went out, worked out from the
    // transactions. A stored figure would be wrong the first time a
    // transaction was recorded and this row was missed, and there would be no
    // way to tell which of the two was right.
    public class Material
    {
        [Key]
        public int MaterialID { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        // Cement, Steel, Electrical, and so on. Free text so the storekeeper
        // is not waiting on a developer to add a category.
        [Required]
        [MaxLength(50)]
        public string Category { get; set; } = string.Empty;

        // Bag, Ton, Piece, Foot. Everything about this material is counted in
        // whatever unit this says.
        [Required]
        [MaxLength(20)]
        public string Unit { get; set; } = string.Empty;

        // At or below this, the material is flagged as running low. Zero means
        // nobody has set a level, so it is never flagged.
        public int LowStockThreshold { get; set; }

        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "Active";

        public ICollection<MaterialTransaction> Transactions { get; set; } =
            new List<MaterialTransaction>();

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
