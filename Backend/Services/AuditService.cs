using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;
using Microsoft.EntityFrameworkCore.Storage;

namespace Backend.Services
{
    // Service layer: the rules of the audit trail.
    public class AuditService : IAuditService
    {
        // What the first row points at, so that every row including the first
        // has a previous hash and the chain has one shape throughout.
        private const string Genesis = "0000000000000000000000000000000000000000000000000000000000000000";

        private readonly IAuditRepository _audit;

        public AuditService(IAuditRepository audit)
        {
            _audit = audit;
        }

        public async Task<IDbContextTransaction?> BeginIfNeededAsync() =>
            _audit.HasActiveTransaction ? null : await _audit.BeginTransactionAsync();

        public async Task RecordAsync(
            string action,
            string module,
            string summary,
            int? userId,
            string userName,
            string userRole,
            int? targetId = null,
            string targetName = "")
        {
            // Postgres keeps times to the microsecond. Trimming here means the
            // value that is hashed is exactly the value that comes back out,
            // otherwise every row would fail its own check when reread.
            var timestamp = new DateTime(DateTime.UtcNow.Ticks / 10 * 10, DateTimeKind.Utc);

            // Join the caller's transaction when there is one, so the audit line
            // and the change it describes stand or fall together.
            var ownTransaction = !_audit.HasActiveTransaction;
            var transaction = ownTransaction ? await _audit.BeginTransactionAsync() : null;

            try
            {
                await _audit.AcquireAppendLockAsync();

                var last = await _audit.GetLastAsync();
                var previousHash = last?.Hash ?? Genesis;

                var entry = new AuditEntry
                {
                    Timestamp = timestamp,
                    UserID = userId,
                    UserName = Shorten(userName, 100),
                    UserRole = Shorten(userRole, 50),
                    Action = Shorten(action, 30),
                    Module = Shorten(module, 50),
                    TargetID = targetId,
                    TargetName = Shorten(targetName, 150),
                    Summary = Shorten(summary, 300),
                    PreviousHash = previousHash
                };

                entry.Hash = ComputeHash(entry);

                await _audit.AddAsync(entry);
                await _audit.SaveAsync();

                if (transaction is not null) await transaction.CommitAsync();
            }
            catch
            {
                if (transaction is not null) await transaction.RollbackAsync();
                throw;
            }
            finally
            {
                if (transaction is not null) await transaction.DisposeAsync();
            }
        }

        public async Task<List<AuditEntryDto>> SearchAsync(
            string? module,
            string? action,
            DateTime? from,
            DateTime? to,
            int limit)
        {
            var rows = await _audit.SearchAsync(module, action, from, to, limit);
            return rows.Select(ToDto).ToList();
        }

        public async Task<AuditVerificationDto> VerifyAsync()
        {
            var rows = await _audit.GetChainAsync();

            var expectedPrevious = Genesis;

            foreach (var row in rows)
            {
                // Two things have to hold: the row points at the row before it,
                // and its own contents still produce the hash it carries.
                var linkIsRight = row.PreviousHash == expectedPrevious;
                var contentIsRight = ComputeHash(row) == row.Hash;

                if (!linkIsRight || !contentIsRight)
                {
                    return new AuditVerificationDto
                    {
                        Intact = false,
                        Checked = rows.Count,
                        BrokenAtID = row.AuditEntryID,
                        Message = linkIsRight
                            ? $"Entry {row.AuditEntryID} does not match its own contents."
                            : $"Entry {row.AuditEntryID} does not follow the entry before it."
                    };
                }

                expectedPrevious = row.Hash;
            }

            return new AuditVerificationDto
            {
                Intact = true,
                Checked = rows.Count,
                BrokenAtID = null,
                Message = rows.Count == 0
                    ? "No entries recorded yet."
                    : $"All {rows.Count} entries verified."
            };
        }

        // The hash covers the previous hash and every field that carries meaning,
        // so changing any of them shows up. The separator keeps two different
        // rows from producing the same text to hash, for example by moving a
        // character from the end of one field to the start of the next.
        private static string ComputeHash(AuditEntry e)
        {
            var text = string.Join('|',
                e.PreviousHash,
                Stamp(e.Timestamp),
                e.UserID?.ToString(CultureInfo.InvariantCulture) ?? "",
                e.UserName,
                e.UserRole,
                e.Action,
                e.Module,
                e.TargetID?.ToString(CultureInfo.InvariantCulture) ?? "",
                e.TargetName,
                e.Summary);

            var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(text));
            return Convert.ToHexStringLower(bytes);
        }

        // Times are always stored as UTC, so a value read back without its kind
        // set is still UTC and is written the same way it was hashed.
        private static string Stamp(DateTime value) =>
            DateTime.SpecifyKind(value, DateTimeKind.Utc)
                    .ToString("O", CultureInfo.InvariantCulture);

        private static string Shorten(string? text, int max) =>
            string.IsNullOrEmpty(text) ? string.Empty
            : text.Length <= max ? text
            : text[..(max - 3)] + "...";

        private static AuditEntryDto ToDto(AuditEntry a) => new()
        {
            AuditEntryID = a.AuditEntryID,
            Timestamp = a.Timestamp,
            UserID = a.UserID,
            UserName = a.UserName,
            UserRole = a.UserRole,
            Action = a.Action,
            Module = a.Module,
            TargetID = a.TargetID,
            TargetName = a.TargetName,
            Summary = a.Summary,
            Hash = a.Hash,
            PreviousHash = a.PreviousHash
        };
    }
}
