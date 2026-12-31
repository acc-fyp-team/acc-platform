using Backend.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Data
{
    // The application's single gateway to the database.
    // Every DbSet below becomes a table. More are added as modules are built.
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
        {
        }

        public DbSet<User> Users => Set<User>();
        public DbSet<UserPermission> UserPermissions => Set<UserPermission>();
        public DbSet<Client> Clients => Set<Client>();
        public DbSet<Employee> Employees => Set<Employee>();
        public DbSet<PendingAction> PendingActions => Set<PendingAction>();
        public DbSet<AuditEntry> AuditEntries => Set<AuditEntry>();
        public DbSet<Project> Projects => Set<Project>();
        public DbSet<ProjectPhase> ProjectPhases => Set<ProjectPhase>();
        public DbSet<Material> Materials => Set<Material>();
        public DbSet<MaterialTransaction> MaterialTransactions => Set<MaterialTransaction>();
        public DbSet<MaterialRequest> MaterialRequests => Set<MaterialRequest>();
        public DbSet<Supplier> Suppliers => Set<Supplier>();
        public DbSet<Assignment> Assignments => Set<Assignment>();
        public DbSet<Attendance> Attendances => Set<Attendance>();
        public DbSet<PurchaseOrder> PurchaseOrders => Set<PurchaseOrder>();
        public DbSet<PurchaseOrderItem> PurchaseOrderItems => Set<PurchaseOrderItem>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // A username can only be used once.
            modelBuilder.Entity<User>()
                .HasIndex(u => u.Username)
                .IsUnique();

            // One row per user + module + action, so a permission can never be stored twice.
            modelBuilder.Entity<UserPermission>()
                .HasIndex(p => new { p.UserID, p.Module, p.Action })
                .IsUnique();

            // Two clients can never share a CNIC.
            modelBuilder.Entity<Client>()
                .HasIndex(c => c.CNIC)
                .IsUnique();

            // Employee CNIC is optional, but two employees can't share one.
            // PostgreSQL treats NULLs as different, so blank CNICs are fine.
            modelBuilder.Entity<Employee>()
                .HasIndex(e => e.CNIC)
                .IsUnique();

            // Before a delete is sent for approval the system checks whether this
            // record is already waiting, so that lookup gets its own index.
            modelBuilder.Entity<PendingAction>()
                .HasIndex(p => new { p.Module, p.TargetID, p.Status });

            // The audit screen filters by date and by module and action, so
            // those two lookups get an index each.
            modelBuilder.Entity<AuditEntry>()
                .HasIndex(a => a.Timestamp);

            modelBuilder.Entity<AuditEntry>()
                .HasIndex(a => new { a.Module, a.Action });

            // A client who still has projects cannot be deleted. Without this
            // the default would quietly take their projects with them, which
            // is never what anyone deleting a contact record intends.
            modelBuilder.Entity<Project>()
                .HasOne(p => p.Client)
                .WithMany()
                .HasForeignKey(p => p.ClientID)
                .OnDelete(DeleteBehavior.Restrict);

            // Phases, on the other hand, are part of their project and have no
            // meaning without it, so they go when it does.
            modelBuilder.Entity<ProjectPhase>()
                .HasOne(p => p.Project)
                .WithMany(p => p.Phases)
                .HasForeignKey(p => p.ProjectID)
                .OnDelete(DeleteBehavior.Cascade);

            // Phases are always read for one project, in order.
            modelBuilder.Entity<ProjectPhase>()
                .HasIndex(p => new { p.ProjectID, p.OrderNo });

            // Two materials with the same name would split one material's
            // stock across two rows.
            modelBuilder.Entity<Material>()
                .HasIndex(m => m.Name)
                .IsUnique();

            // Movements are the only record of how much stock there is, so
            // deleting a material must not be able to take them with it.
            // The service refuses that delete; this stops the database from
            // allowing it either.
            modelBuilder.Entity<MaterialTransaction>()
                .HasOne(t => t.Material)
                .WithMany(m => m.Transactions)
                .HasForeignKey(t => t.MaterialID)
                .OnDelete(DeleteBehavior.Restrict);

            // Stock already issued to a project stays on the record even if
            // the project is removed; the name is kept on the movement.
            modelBuilder.Entity<MaterialTransaction>()
                .HasOne(t => t.Project)
                .WithMany()
                .HasForeignKey(t => t.ProjectID)
                .OnDelete(DeleteBehavior.SetNull);

            // Stock is summed per material on every read.
            modelBuilder.Entity<MaterialTransaction>()
                .HasIndex(t => new { t.MaterialID, t.IsCancelled });

            // A material can only be deleted when no stock has ever moved on
            // it, and an approved request always moved some. So anything left
            // here is an unanswered or refused ask with no stock behind it,
            // and it goes with the material.
            modelBuilder.Entity<MaterialRequest>()
                .HasOne(r => r.Material)
                .WithMany()
                .HasForeignKey(r => r.MaterialID)
                .OnDelete(DeleteBehavior.Cascade);

            // The project and phase a request was raised for may be removed
            // later; the request keeps their names and stays readable.
            modelBuilder.Entity<MaterialRequest>()
                .HasOne(r => r.Project)
                .WithMany()
                .HasForeignKey(r => r.ProjectID)
                .OnDelete(DeleteBehavior.SetNull);

            modelBuilder.Entity<MaterialRequest>()
                .HasOne(r => r.Phase)
                .WithMany()
                .HasForeignKey(r => r.PhaseID)
                .OnDelete(DeleteBehavior.SetNull);

            // The review screen opens on the pending ones.
            modelBuilder.Entity<MaterialRequest>()
                .HasIndex(r => r.Status);

            // One row per supplier, so purchases are never split across two
            // spellings of the same name.
            modelBuilder.Entity<Supplier>()
                .HasIndex(s => s.Name)
                .IsUnique();

            // A supplier who has delivered cannot be deleted, which the service
            // refuses with a message. This is only the backstop: were one
            // removed anyway, the delivery keeps the name it was recorded with.
            modelBuilder.Entity<MaterialTransaction>()
                .HasOne(t => t.Supplier)
                .WithMany(s => s.Deliveries)
                .HasForeignKey(t => t.SupplierID)
                .OnDelete(DeleteBehavior.SetNull);

            // An employee who has been placed on a project cannot be deleted:
            // the placement is what their attendance and pay hang off. The
            // employee service turns this into a readable message.
            modelBuilder.Entity<Assignment>()
                .HasOne(a => a.Employee)
                .WithMany()
                .HasForeignKey(a => a.EmployeeID)
                .OnDelete(DeleteBehavior.Restrict);

            // A placement has no meaning without its project, so it goes when
            // the project does.
            modelBuilder.Entity<Assignment>()
                .HasOne(a => a.Project)
                .WithMany()
                .HasForeignKey(a => a.ProjectID)
                .OnDelete(DeleteBehavior.Cascade);

            // Who is on a project, and whether a person is already placed on it.
            modelBuilder.Entity<Assignment>()
                .HasIndex(a => new { a.ProjectID, a.EmployeeID });

            // Attendance belongs to the placement, so it goes when that goes.
            // The service refuses to delete a placement that has any, which is
            // why this should never actually fire.
            modelBuilder.Entity<Attendance>()
                .HasOne(a => a.Assignment)
                .WithMany()
                .HasForeignKey(a => a.AssignmentID)
                .OnDelete(DeleteBehavior.Cascade);

            // One record per placement per day, enforced here and not only in
            // the code. Two rows for the same day would make the sheet
            // disagree with itself depending on which one was read.
            modelBuilder.Entity<Attendance>()
                .HasIndex(a => new { a.AssignmentID, a.Date })
                .IsUnique();

            // Two orders must never share a number; people refer to them by it.
            modelBuilder.Entity<PurchaseOrder>()
                .HasIndex(o => o.PONumber)
                .IsUnique();

            // The supplier may go, the order stays readable by the name kept
            // on it.
            modelBuilder.Entity<PurchaseOrder>()
                .HasOne(o => o.Supplier)
                .WithMany()
                .HasForeignKey(o => o.SupplierID)
                .OnDelete(DeleteBehavior.SetNull);

            // Lines belong to their order and go with it.
            modelBuilder.Entity<PurchaseOrderItem>()
                .HasOne(i => i.PurchaseOrder)
                .WithMany(o => o.Items)
                .HasForeignKey(i => i.PurchaseOrderID)
                .OnDelete(DeleteBehavior.Cascade);

            // A material that has been ordered cannot be deleted out from
            // under the order. The material service turns this into a
            // readable message.
            modelBuilder.Entity<PurchaseOrderItem>()
                .HasOne(i => i.Material)
                .WithMany()
                .HasForeignKey(i => i.MaterialID)
                .OnDelete(DeleteBehavior.Restrict);

            // The list opens on what is still outstanding.
            modelBuilder.Entity<PurchaseOrder>()
                .HasIndex(o => o.Status);
        }
    }
}
