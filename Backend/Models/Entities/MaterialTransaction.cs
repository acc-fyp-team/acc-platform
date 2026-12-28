using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models.Entities
{
    // One movement of stock: something came in, or something went out to a
    // project. Together these are the only record of how much there is.
    public class MaterialTransaction
    {
        [Key]
        public int TransactionID { get; set; }

        [Required]
        public int MaterialID { get; set; }
        public Material? Material { get; set; }

        // Restock for stock coming in, Issue for stock going out.
        [Required]
        [MaxLength(20)]
        public string Type { get; set; } = string.Empty;

        [Column(TypeName = "decimal(18,2)")]
        public decimal Quantity { get; set; }

        // The price per unit as it was on the day. Kept on the transaction and
        // not read back from the material, so what a project was charged stays
        // correct after the supplier raises his rate.
        [Column(TypeName = "decimal(18,2)")]
        public decimal Rate { get; set; }

        // Where it went. Only an issue has these.
        public int? ProjectID { get; set; }
        public Project? Project { get; set; }

        public int? PhaseID { get; set; }

        // The project's name as it was when the stock went out, so an old
        // movement still reads correctly if the project is renamed or removed.
        [MaxLength(100)]
        public string? ProjectName { get; set; }

        // Who it came from. Only a restock has this; the name is kept on the
        // row as well so an old delivery still reads correctly if the supplier
        // record is removed.
        public int? SupplierID { get; set; }
        public Supplier? Supplier { get; set; }

        [MaxLength(100)]
        public string? SupplierName { get; set; }

        [MaxLength(255)]
        public string? Note { get; set; }

        // A mistake is cancelled, not deleted. The movement stops counting
        // toward stock, but the record of it having happened remains - which
        // is the whole point of keeping a history.
        public bool IsCancelled { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Who recorded it, copied in so the line still reads correctly later.
        public int? RecordedByUserID { get; set; }

        [MaxLength(100)]
        public string RecordedByName { get; set; } = string.Empty;
    }
}
