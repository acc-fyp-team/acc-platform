using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: the rules of the approval workflow.
    public class PendingActionService : IPendingActionService
    {
        private readonly IPendingActionRepository _requests;
        private readonly IClientService _clients;
        private readonly IEmployeeService _employees;
        private readonly IProjectService _projects;
        private readonly IMaterialService _materials;
        private readonly ISupplierService _suppliers;
        private readonly IAssignmentService _assignments;
        private readonly IPurchaseOrderService _purchaseOrders;
        private readonly IAuditService _audit;

        public PendingActionService(
            IPendingActionRepository requests,
            IClientService clients,
            IEmployeeService employees,
            IProjectService projects,
            IMaterialService materials,
            ISupplierService suppliers,
            IAssignmentService assignments,
            IPurchaseOrderService purchaseOrders,
            IAuditService audit)
        {
            _requests = requests;
            _clients = clients;
            _employees = employees;
            _projects = projects;
            _materials = materials;
            _suppliers = suppliers;
            _assignments = assignments;
            _purchaseOrders = purchaseOrders;
            _audit = audit;
        }

        public async Task<List<PendingActionDto>> GetAllAsync()
        {
            var rows = await _requests.GetAllAsync();
            return rows.Select(ToDto).ToList();
        }

        public Task<int> GetPendingCountAsync() => _requests.GetPendingCountAsync();

        public async Task<ApprovalResult> CreateAsync(
            string module,
            string action,
            int targetId,
            string targetName,
            int requestedByUserId,
            string requestedByName,
            string requestedByRole)
        {
            // Asking twice for the same record would leave two requests that each
            // try to delete it, so the second is turned away.
            if (await _requests.HasPendingAsync(module, targetId))
                return new ApprovalResult(false, 409, "This record is already waiting for approval.");

            await _requests.AddAsync(new PendingAction
            {
                RequestedByUserID = requestedByUserId,
                RequestedByName = Shorten(requestedByName, 100),
                RequestedByRole = Shorten(requestedByRole, 50),
                Module = module,
                Action = action,
                TargetID = targetId,
                TargetName = Shorten(targetName, 150),
                Status = "Pending",
                CreatedAt = DateTime.UtcNow
            });

            await _requests.SaveAsync();
            return new ApprovalResult(true, 202, null);
        }

        public async Task<ApprovalResult> ResolveAsync(
            int id,
            ResolvePendingActionDto dto,
            int resolverUserId,
            string resolverName,
            string resolverRole)
        {
            var request = await _requests.GetByIdAsync(id);
            if (request is null)
                return new ApprovalResult(false, 404, "Request not found.");

            if (request.Status != "Pending")
                return new ApprovalResult(false, 400, "This request has already been resolved.");

            // The point of the workflow: a second person has to agree. Someone
            // approving their own request would make the whole check pointless.
            if (request.RequestedByUserID == resolverUserId)
                return new ApprovalResult(false, 403, "You can't resolve your own request.");

            var status = dto.Status?.Trim();
            if (status != "Approved" && status != "Rejected")
                return new ApprovalResult(false, 400, "Status must be Approved or Rejected.");

            if (status == "Rejected")
            {
                // Nothing is deleted, but the decision is still part of the
                // record, so it is written with the same transaction.
                await using var rejection = await _audit.BeginIfNeededAsync();

                MarkResolved(request, status, dto.Reason, resolverUserId, resolverName);
                await _requests.SaveAsync();
                await RecordDecisionAsync(request, "Rejected", resolverUserId, resolverName, resolverRole);

                if (rejection is not null) await rejection.CommitAsync();
                return new ApprovalResult(true, 200, null);
            }

            // Approving means two writes: the record goes, and the request is
            // marked done. One transaction keeps them together, so a failure can
            // never leave a deleted record with a request still waiting on it.
            await using var transaction = await _requests.BeginTransactionAsync();

            var failure = await PerformAsync(request);
            if (failure is not null)
            {
                await transaction.RollbackAsync();
                return new ApprovalResult(false, 400, failure);
            }

            MarkResolved(request, status, dto.Reason, resolverUserId, resolverName);
            await _requests.SaveAsync();

            // Two lines, because two things happened: a record was removed, and
            // somebody decided it should be. The removal is filed under the
            // module it belongs to, where anyone looking for that record's
            // history would go, and it names the person who asked for it.
            await _audit.RecordAsync(
                "Deleted", request.Module,
                $"Deleted {Noun(request.Module)} {request.TargetName}, approved by {resolverName}",
                request.RequestedByUserID, request.RequestedByName, request.RequestedByRole,
                request.TargetID, request.TargetName);

            await RecordDecisionAsync(request, "Approved", resolverUserId, resolverName, resolverRole);

            await transaction.CommitAsync();

            return new ApprovalResult(true, 200, null);
        }

        public Task<bool> DeleteAsync(int id) => _requests.DeleteAsync(id);

        // Clearing the list throws away requests nobody has decided on yet, so
        // unlike a single delete this one is written to the audit trail: the
        // count is the only record left afterwards.
        public async Task<(int Removed, int WerePending)> DeleteAllAsync(
            int userId,
            string userName,
            string userRole)
        {
            var werePending = await _requests.GetPendingCountAsync();
            var removed = await _requests.DeleteAllAsync();

            if (removed > 0)
            {
                var pendingNote = werePending > 0
                    ? $", {werePending} still awaiting a decision"
                    : "";

                await _audit.RecordAsync(
                    "Delete", "Approvals",
                    $"Cleared the approval list ({removed} request(s){pendingNote})",
                    userId, userName, userRole);
            }

            return (removed, werePending);
        }

        // Carries out an approved request. Returns null when it worked, or the
        // reason it could not be done. The record is deleted through its own
        // service, so the same rules apply as a direct delete would - things can
        // change while a request waits.
        private async Task<string?> PerformAsync(PendingAction request)
        {
            const string gone = "Could not complete the action. The record may no longer exist.";

            // Only a delete goes through approval today.
            if (request.Action != "Delete") return gone;

            switch (request.Module)
            {
                case "Clients":
                {
                    var result = await _clients.DeleteAsync(request.TargetID);
                    return result.Success ? null : result.Error ?? gone;
                }
                case "Employees":
                {
                    var result = await _employees.DeleteAsync(request.TargetID);
                    return result.Success ? null : result.Error ?? gone;
                }
                case "Projects":
                {
                    var result = await _projects.DeleteAsync(request.TargetID);
                    return result.Success ? null : result.Error ?? gone;
                }
                case "Materials":
                {
                    var result = await _materials.DeleteAsync(request.TargetID);
                    return result.Success ? null : result.Error ?? gone;
                }
                case "Suppliers":
                {
                    var result = await _suppliers.DeleteAsync(request.TargetID);
                    return result.Success ? null : result.Error ?? gone;
                }
                case "Assignments":
                {
                    var result = await _assignments.DeleteAsync(request.TargetID);
                    return result.Success ? null : result.Error ?? gone;
                }
                case "PurchaseOrders":
                {
                    var result = await _purchaseOrders.DeleteAsync(request.TargetID);
                    return result.Success ? null : result.Error ?? gone;
                }
                default:
                    return gone;
            }
        }

        private static void MarkResolved(
            PendingAction request,
            string status,
            string? reason,
            int resolverUserId,
            string resolverName)
        {
            request.Status = status;
            request.Reason = string.IsNullOrWhiteSpace(reason) ? null : Shorten(reason.Trim(), 300);
            request.ResolvedByUserID = resolverUserId;
            request.ResolvedByName = Shorten(resolverName, 100);
            request.ResolvedAt = DateTime.UtcNow;
        }

        private static string Shorten(string text, int max) =>
            string.IsNullOrEmpty(text) || text.Length <= max ? text ?? string.Empty : text[..(max - 3)] + "...";

        // The decision itself, filed under Approvals.
        private Task RecordDecisionAsync(
            PendingAction request,
            string decision,
            int resolverUserId,
            string resolverName,
            string resolverRole) =>
            _audit.RecordAsync(
                decision, "Approvals",
                $"{decision} {request.RequestedByName}'s request to delete "
                + $"{Noun(request.Module)} {request.TargetName}",
                resolverUserId, resolverName, resolverRole,
                request.PendingActionID, request.TargetName);

        // "Clients" reads better as "client" inside a sentence.
        private static string Noun(string module) =>
            module.TrimEnd('s').ToLowerInvariant();

        private static PendingActionDto ToDto(PendingAction p) => new()
        {
            PendingActionID = p.PendingActionID,
            RequestedByUserID = p.RequestedByUserID,
            RequestedByName = p.RequestedByName,
            RequestedByRole = p.RequestedByRole,
            Module = p.Module,
            Action = p.Action,
            TargetID = p.TargetID,
            TargetName = p.TargetName,
            Status = p.Status,
            ResolvedByName = p.ResolvedByName,
            Reason = p.Reason,
            CreatedAt = p.CreatedAt,
            ResolvedAt = p.ResolvedAt
        };
    }
}
