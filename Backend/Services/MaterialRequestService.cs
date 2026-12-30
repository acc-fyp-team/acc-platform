using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: the rules about material requests live here.
    //
    // A request never changes stock by itself. Approving one issues the stock
    // through the material service, so the quantity leaves by exactly the same
    // path and the same checks as stock issued by hand.
    public class MaterialRequestService : IMaterialRequestService
    {
        private const string Pending = "Pending";
        private const string Approved = "Approved";
        private const string Rejected = "Rejected";

        private readonly IMaterialRequestRepository _requests;
        private readonly IMaterialService _materials;

        public MaterialRequestService(
            IMaterialRequestRepository requests,
            IMaterialService materials)
        {
            _requests = requests;
            _materials = materials;
        }

        public async Task<List<MaterialRequestDto>> GetAllAsync()
        {
            var requests = await _requests.GetAllAsync();

            // How much of each material there is, taken from the material
            // service so the stock rule stays in one place.
            var stock = (await _materials.GetAllAsync())
                .ToDictionary(m => m.MaterialID, m => m.CurrentStock);

            return requests.Select(r => ToDto(r, Available(stock, r.MaterialID))).ToList();
        }

        public async Task<MaterialRequestResult> CreateAsync(
            CreateMaterialRequestDto dto, int userId, string userName)
        {
            var material = await _materials.GetByIdAsync(dto.MaterialID);
            if (material is null)
                return Fail(404, "Material not found.");

            if (!string.Equals(material.Status, "Active", StringComparison.OrdinalIgnoreCase))
                return Fail(400, $"{material.Name} is not in use any more.");

            if (dto.Quantity <= 0)
                return Fail(400, "Enter how much is needed.");

            // The project has to be one that can still take material, and the
            // phase has to belong to it.
            var targets = await _materials.GetStockTargetsAsync();
            var project = targets.FirstOrDefault(p => p.ProjectID == dto.ProjectID);

            if (project is null)
                return Fail(400, "Choose a project that is still running.");

            StockPhaseDto? phase = null;
            if (dto.PhaseID is { } phaseId)
            {
                phase = project.Phases.FirstOrDefault(p => p.PhaseID == phaseId);
                if (phase is null)
                    return Fail(400, "That phase does not belong to the project you chose.");
            }

            // Nothing here checks the request against the stock on hand. The
            // field asks for what the work needs; whether there is enough is
            // answered when the request is reviewed.
            var request = new MaterialRequest
            {
                MaterialID = material.MaterialID,
                ProjectID = project.ProjectID,
                ProjectTitle = project.Title,
                PhaseID = phase?.PhaseID,
                PhaseName = phase?.Name,
                Quantity = dto.Quantity,
                Note = Clean(dto.Note),
                Status = Pending,
                RequestedByUserID = userId,
                RequestedByName = userName,
                CreatedAt = DateTime.UtcNow
            };

            await _requests.AddAsync(request);
            await _requests.SaveAsync();

            // The name and unit are passed in rather than read off the
            // navigation: this request was just built, so its Material is not
            // loaded, and filling it in here would hand the context a second
            // material to insert.
            return new MaterialRequestResult(
                true, 201, null,
                ToDto(request, material.Name, material.Unit, material.CurrentStock));
        }

        public async Task<MaterialRequestResult> ApproveAsync(int id, int userId, string userName)
        {
            var request = await _requests.GetByIdAsync(id);
            if (request is null)
                return Fail(404, "Request not found.");

            if (request.Status != Pending)
                return Fail(400, $"This request has already been {request.Status.ToLower()}.");

            if (request.ProjectID is not { } projectId)
                return Fail(400, "The project this was raised for no longer exists.");

            // Approving is the stock going out. The material service does it,
            // so the stock check, the project check and the rate are the same
            // as for any other issue, and the movement shows up in the
            // material's own history.
            var issue = await _materials.IssueAsync(
                request.MaterialID,
                new IssueDto
                {
                    Quantity = request.Quantity,
                    ProjectID = projectId,
                    PhaseID = request.PhaseID,
                    Note = $"Request #{request.RequestID} from {request.RequestedByName}"
                },
                userId,
                userName);

            // Not enough stock, or the project has closed since: the request
            // stays pending and the reason goes back as it is.
            if (!issue.Success)
                return Fail(issue.StatusCode, issue.Error);

            request.Status = Approved;
            request.ResolvedByUserID = userId;
            request.ResolvedByName = userName;
            request.ResolvedAt = DateTime.UtcNow;

            await _requests.SaveAsync();

            return new MaterialRequestResult(
                true, 200, null, ToDto(request, issue.Data?.CurrentStock ?? 0));
        }

        public async Task<MaterialRequestResult> RejectAsync(
            int id, RejectRequestDto dto, int userId, string userName)
        {
            var request = await _requests.GetByIdAsync(id);
            if (request is null)
                return Fail(404, "Request not found.");

            if (request.Status != Pending)
                return Fail(400, $"This request has already been {request.Status.ToLower()}.");

            request.Status = Rejected;
            request.ResolveNote = Clean(dto.Note);
            request.ResolvedByUserID = userId;
            request.ResolvedByName = userName;
            request.ResolvedAt = DateTime.UtcNow;

            await _requests.SaveAsync();

            var material = await _materials.GetByIdAsync(request.MaterialID);

            return new MaterialRequestResult(
                true, 200, null, ToDto(request, material?.CurrentStock ?? 0));
        }

        public async Task<MaterialRequestResult> CancelAsync(int id, int userId)
        {
            var request = await _requests.GetByIdAsync(id);
            if (request is null)
                return Fail(404, "Request not found.");

            // Somebody else's request is not yours to withdraw. Turning one
            // down is the office's job, and that is a rejection with a reason.
            if (request.RequestedByUserID != userId)
                return Fail(403, "You can only withdraw a request you raised yourself.");

            if (request.Status != Pending)
                return Fail(400,
                    $"This request has already been {request.Status.ToLower()} " +
                    "and can no longer be withdrawn.");

            var material = await _materials.GetByIdAsync(request.MaterialID);
            var dto = ToDto(request, material?.Name ?? string.Empty,
                material?.Unit ?? string.Empty, material?.CurrentStock ?? 0);

            _requests.Remove(request);
            await _requests.SaveAsync();

            return new MaterialRequestResult(true, 200, null, dto);
        }

        // ----------------------------------------------------------- helpers

        private static MaterialRequestResult Fail(int status, string? error) =>
            new(false, status, error, null);

        private static decimal Available(Dictionary<int, decimal> stock, int materialId) =>
            stock.TryGetValue(materialId, out var value) ? value : 0;

        private static string? Clean(string? text) =>
            string.IsNullOrWhiteSpace(text) ? null : text.Trim();

        private static MaterialRequestDto ToDto(MaterialRequest r, decimal available) =>
            ToDto(r, r.Material?.Name ?? string.Empty, r.Material?.Unit ?? string.Empty, available);

        private static MaterialRequestDto ToDto(
            MaterialRequest r, string materialName, string unit, decimal available) => new()
        {
            RequestID = r.RequestID,
            MaterialID = r.MaterialID,
            MaterialName = materialName,
            Unit = unit,
            Quantity = r.Quantity,
            AvailableStock = available,
            ProjectID = r.ProjectID,
            ProjectTitle = r.ProjectTitle,
            PhaseID = r.PhaseID,
            PhaseName = r.PhaseName,
            Note = r.Note,
            Status = r.Status,
            RequestedByUserID = r.RequestedByUserID,
            RequestedByName = r.RequestedByName,
            CreatedAt = r.CreatedAt,
            ResolvedByName = r.ResolvedByName,
            ResolvedAt = r.ResolvedAt,
            ResolveNote = r.ResolveNote
        };
    }
}
