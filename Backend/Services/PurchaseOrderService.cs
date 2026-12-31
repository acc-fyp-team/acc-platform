using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: the rules about purchase orders live here.
    //
    // An order is paperwork until it is received. Receiving it is the one
    // thing in this service that moves stock, and it does so through the
    // material service, so an order's material comes in by exactly the same
    // path and the same rules as any other delivery.
    public class PurchaseOrderService : IPurchaseOrderService
    {
        private const string Draft = "Draft";
        private const string Sent = "Sent";
        private const string Received = "Received";
        private const string Cancelled = "Cancelled";

        // The same ceiling the restock form uses: an extra zero in a rate is a
        // typing mistake, not a price.
        private const decimal MaxRate = 1_000_000_000m;

        private readonly IPurchaseOrderRepository _orders;
        private readonly ISupplierRepository _suppliers;
        private readonly IMaterialService _materials;

        public PurchaseOrderService(
            IPurchaseOrderRepository orders,
            ISupplierRepository suppliers,
            IMaterialService materials)
        {
            _orders = orders;
            _suppliers = suppliers;
            _materials = materials;
        }

        public async Task<List<PurchaseOrderDto>> GetAllAsync() =>
            (await _orders.GetAllAsync()).Select(ToDto).ToList();

        public async Task<PurchaseOrderDto?> GetByIdAsync(int id)
        {
            var order = await _orders.GetByIdAsync(id);
            return order is null ? null : ToDto(order);
        }

        public async Task<PurchaseOrderResult> CreateAsync(
            CreatePurchaseOrderDto dto, int userId, string userName)
        {
            var (supplier, lines, error) = await ValidateAsync(dto);
            if (error is not null) return Fail(400, error);

            var order = new PurchaseOrder
            {
                // A placeholder only: the real number comes from the id, which
                // does not exist until the row does.
                PONumber = "PO",
                SupplierID = supplier!.SupplierID,
                SupplierName = supplier.Name,
                OrderDate = dto.OrderDate,
                ExpectedDate = dto.ExpectedDate,
                Status = Draft,
                Notes = Clean(dto.Notes),
                CreatedByUserID = userId,
                CreatedByName = userName,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
                Items = lines
            };

            await _orders.AddAsync(order);
            await _orders.SaveAsync();

            // Numbered from the id, so two orders can never collide however
            // many people are writing them at once.
            order.PONumber = $"PO-{order.PurchaseOrderID:D4}";
            await _orders.SaveAsync();

            return new PurchaseOrderResult(true, 201, null, ToDto(order));
        }

        public async Task<PurchaseOrderResult> UpdateAsync(int id, CreatePurchaseOrderDto dto)
        {
            var order = await _orders.GetByIdAsync(id);
            if (order is null) return Fail(404, "Purchase order not found.");

            // Once an order has gone to the supplier it is a record of what
            // was asked for. Changing it afterwards would make the delivery
            // disagree with the paperwork.
            if (order.Status != Draft)
                return Fail(400,
                    $"{order.PONumber} has been {order.Status.ToLower()} and can no longer be " +
                    "edited.");

            var (supplier, lines, error) = await ValidateAsync(dto);
            if (error is not null) return Fail(400, error);

            // The lines are replaced wholesale. Matching them up one by one
            // would be guesswork about which line the user meant to change.
            _orders.RemoveItems(order.Items.ToList());
            order.Items = lines;

            order.SupplierID = supplier!.SupplierID;
            order.SupplierName = supplier.Name;
            order.OrderDate = dto.OrderDate;
            order.ExpectedDate = dto.ExpectedDate;
            order.Notes = Clean(dto.Notes);
            order.UpdatedAt = DateTime.UtcNow;

            await _orders.SaveAsync();

            return new PurchaseOrderResult(true, 200, null, ToDto(order));
        }

        public async Task<PurchaseOrderResult> SendAsync(int id)
        {
            var order = await _orders.GetByIdAsync(id);
            if (order is null) return Fail(404, "Purchase order not found.");

            if (order.Status != Draft)
                return Fail(400, $"{order.PONumber} has already been {order.Status.ToLower()}.");

            order.Status = Sent;
            order.UpdatedAt = DateTime.UtcNow;
            await _orders.SaveAsync();

            return new PurchaseOrderResult(true, 200, null, ToDto(order));
        }

        public async Task<PurchaseOrderResult> ReceiveAsync(int id, int userId, string userName)
        {
            var order = await _orders.GetByIdAsync(id);
            if (order is null) return Fail(404, "Purchase order not found.");

            if (order.Status is Received or Cancelled)
                return Fail(400, $"{order.PONumber} has already been {order.Status.ToLower()}.");

            if (order.Items.Count == 0)
                return Fail(400, "This order has no lines, so there is nothing to receive.");

            // Every line is taken in through the material service, so the
            // stock figure, the average cost and the material's own history
            // are all worked out exactly as they are for any other delivery.
            foreach (var item in order.Items)
            {
                var restock = await _materials.RestockAsync(item.MaterialID, new RestockDto
                {
                    Quantity = item.Quantity,
                    Rate = item.Rate,
                    SupplierID = order.SupplierID,
                    Note = $"{order.PONumber} from {order.SupplierName}"
                }, userId, userName);

                // The controller wraps this in a transaction, so a line that
                // fails leaves none of the others taken in either. An order is
                // received whole or not at all.
                if (!restock.Success)
                    return Fail(restock.StatusCode,
                        $"{item.MaterialName}: {restock.Error}");
            }

            order.Status = Received;
            order.ReceivedAt = DateTime.UtcNow;
            order.ReceivedByName = userName;
            order.UpdatedAt = DateTime.UtcNow;

            await _orders.SaveAsync();

            return new PurchaseOrderResult(true, 200, null, ToDto(order));
        }

        public async Task<PurchaseOrderResult> CancelAsync(int id)
        {
            var order = await _orders.GetByIdAsync(id);
            if (order is null) return Fail(404, "Purchase order not found.");

            // A received order moved stock. Cancelling it would leave that
            // material in the store with nothing behind it; the way back is to
            // cancel the movements on the material itself.
            if (order.Status == Received)
                return Fail(400,
                    $"{order.PONumber} has been received and its material is in stock. " +
                    "Cancel the movements on the material instead.");

            if (order.Status == Cancelled)
                return Fail(400, $"{order.PONumber} is already cancelled.");

            order.Status = Cancelled;
            order.UpdatedAt = DateTime.UtcNow;
            await _orders.SaveAsync();

            return new PurchaseOrderResult(true, 200, null, ToDto(order));
        }

        public async Task<PurchaseOrderResult> DeleteAsync(int id)
        {
            var order = await _orders.GetByIdAsync(id);
            if (order is null) return Fail(404, "Purchase order not found.");

            // Only something never sent can be thrown away. Anything else is
            // part of the record and is cancelled, not erased.
            if (order.Status != Draft)
                return Fail(400,
                    $"{order.PONumber} has been {order.Status.ToLower()}, so it cannot be " +
                    "deleted. Cancel it instead.");

            var dto = ToDto(order);

            _orders.Remove(order);
            await _orders.SaveAsync();

            return new PurchaseOrderResult(true, 200, null, dto);
        }

        // ----------------------------------------------------------- helpers

        private static PurchaseOrderResult Fail(int status, string? error) =>
            new(false, status, error, null);

        private static string? Clean(string? text) =>
            string.IsNullOrWhiteSpace(text) ? null : text.Trim();

        private async Task<(Supplier? Supplier, List<PurchaseOrderItem> Lines, string? Error)>
            ValidateAsync(CreatePurchaseOrderDto dto)
        {
            var empty = new List<PurchaseOrderItem>();

            var supplier = await _suppliers.GetByIdAsync(dto.SupplierID);
            if (supplier is null)
                return (null, empty, "Choose a supplier.");

            if (!string.Equals(supplier.Status, "Active", StringComparison.OrdinalIgnoreCase))
                return (null, empty, $"{supplier.Name} is not in use any more.");

            if (dto.Items.Count == 0)
                return (null, empty, "Add at least one material to the order.");

            if (dto.OrderDate.Year < 2000)
                return (null, empty, "Enter a valid order date.");

            if (dto.ExpectedDate is { } expected && expected < dto.OrderDate)
                return (null, empty, "The expected date cannot be before the order date.");

            // The same material twice would leave the order saying two
            // different things about one line.
            var duplicate = dto.Items
                .GroupBy(i => i.MaterialID)
                .FirstOrDefault(g => g.Count() > 1);

            if (duplicate is not null)
                return (null, empty,
                    "The same material appears twice. Put it on one line with the full quantity.");

            var lines = new List<PurchaseOrderItem>();

            foreach (var item in dto.Items)
            {
                var material = await _materials.GetByIdAsync(item.MaterialID);
                if (material is null)
                    return (null, empty, "One of the materials no longer exists.");

                if (!string.Equals(material.Status, "Active", StringComparison.OrdinalIgnoreCase))
                    return (null, empty, $"{material.Name} is not in use any more.");

                if (item.Quantity <= 0)
                    return (null, empty, $"Enter how much {material.Name} is being ordered.");

                if (item.Rate < 0)
                    return (null, empty, $"The rate for {material.Name} cannot be negative.");

                if (item.Rate > MaxRate)
                    return (null, empty,
                        $"The rate for {material.Name} looks wrong. Enter a smaller amount.");

                lines.Add(new PurchaseOrderItem
                {
                    MaterialID = material.MaterialID,
                    MaterialName = material.Name,
                    Unit = material.Unit,
                    Quantity = decimal.Round(item.Quantity, 2),
                    Rate = decimal.Round(item.Rate, 2)
                });
            }

            return (supplier, lines, null);
        }

        private static PurchaseOrderDto ToDto(PurchaseOrder o)
        {
            var items = o.Items
                .Select(i => new PurchaseOrderItemDto
                {
                    ItemID = i.ItemID,
                    MaterialID = i.MaterialID,
                    MaterialName = i.MaterialName,
                    Unit = i.Unit,
                    Quantity = i.Quantity,
                    Rate = i.Rate,
                    LineTotal = i.Quantity * i.Rate
                })
                .ToList();

            return new PurchaseOrderDto
            {
                PurchaseOrderID = o.PurchaseOrderID,
                PONumber = o.PONumber,
                SupplierID = o.SupplierID,
                SupplierName = o.SupplierName,
                OrderDate = o.OrderDate,
                ExpectedDate = o.ExpectedDate,
                Status = o.Status,
                Notes = o.Notes,
                Items = items,

                // Added up here and nowhere else.
                Total = items.Sum(i => i.LineTotal),
                ItemCount = items.Count,

                CanEdit = o.Status == Draft,
                CanSend = o.Status == Draft,
                CanReceive = o.Status is Draft or Sent,
                CanCancel = o.Status is Draft or Sent,

                CreatedByName = o.CreatedByName,
                ReceivedAt = o.ReceivedAt,
                ReceivedByName = o.ReceivedByName,
                CreatedAt = o.CreatedAt
            };
        }
    }
}
