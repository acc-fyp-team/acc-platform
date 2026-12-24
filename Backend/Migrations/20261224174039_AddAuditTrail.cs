using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddAuditTrail : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AuditEntries",
                columns: table => new
                {
                    AuditEntryID = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Timestamp = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UserID = table.Column<int>(type: "integer", nullable: true),
                    UserName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    UserRole = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    Action = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    Module = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    TargetID = table.Column<int>(type: "integer", nullable: true),
                    TargetName = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    Summary = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    PreviousHash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AuditEntries", x => x.AuditEntryID);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AuditEntries_Module_Action",
                table: "AuditEntries",
                columns: new[] { "Module", "Action" });

            migrationBuilder.CreateIndex(
                name: "IX_AuditEntries_Timestamp",
                table: "AuditEntries",
                column: "Timestamp");

            // The audit trail is append only, and this is where that is actually
            // enforced. The application has no code that changes a row and no
            // endpoint that could, but those are only promises about this one
            // program. The database refusing the statement outright also covers
            // a direct connection, a SQL console, or a future mistake in code.
            //
            // TRUNCATE gets its own trigger because it does not fire row level
            // triggers, so without it the whole table could still be emptied in
            // one statement.
            //
            // The table's owner can still disable a trigger or drop the table.
            // That is why each row also carries the hash of the one before it:
            // the trigger stops a change being made, and the chain shows it if
            // one was made some other way.
            migrationBuilder.Sql("""
                CREATE OR REPLACE FUNCTION acc_audit_entries_immutable()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $$
                BEGIN
                    RAISE EXCEPTION
                        'AuditEntries is append only: % is not allowed on this table', TG_OP
                        USING ERRCODE = 'restrict_violation';
                END;
                $$;

                CREATE TRIGGER audit_entries_no_update
                    BEFORE UPDATE ON "AuditEntries"
                    FOR EACH ROW EXECUTE FUNCTION acc_audit_entries_immutable();

                CREATE TRIGGER audit_entries_no_delete
                    BEFORE DELETE ON "AuditEntries"
                    FOR EACH ROW EXECUTE FUNCTION acc_audit_entries_immutable();

                CREATE TRIGGER audit_entries_no_truncate
                    BEFORE TRUNCATE ON "AuditEntries"
                    FOR EACH STATEMENT EXECUTE FUNCTION acc_audit_entries_immutable();
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Dropping the table takes its triggers with it; the function it
            // called is separate and has to be dropped on its own.
            migrationBuilder.DropTable(
                name: "AuditEntries");

            migrationBuilder.Sql("DROP FUNCTION IF EXISTS acc_audit_entries_immutable();");
        }
    }
}
