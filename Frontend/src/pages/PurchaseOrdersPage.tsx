import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ClipboardList, Package, Plus, Search, Trash2, X } from 'lucide-react'
import AppLayout from '../components/AppLayout'
import Modal from '../components/Modal'
import {
  EmptyState,
  Field,
  ToastBox,
  amountInWords,
  asDate,
  inputClass,
  moneyFull,
  moneyShort,
  type Toast,
} from '../components/ListUI'
import { SkeletonRows } from '../components/Skeleton'
import { api, errorMessage } from '../lib/api'

type Item = {
  itemID: number
  materialID: number
  materialName: string
  unit: string
  quantity: number
  rate: number
  lineTotal: number
}

type Order = {
  purchaseOrderID: number
  poNumber: string
  supplierID: number | null
  supplierName: string
  orderDate: string
  expectedDate: string | null
  status: string
  notes: string | null
  items: Item[]
  total: number
  itemCount: number
  canEdit: boolean
  canSend: boolean
  canReceive: boolean
  canCancel: boolean
  createdByName: string
  receivedAt: string | null
  receivedByName: string | null
}

type Supplier = { supplierID: number; name: string; status: string }
type Material = { materialID: number; name: string; unit: string; status: string }

type Filter = 'All' | 'Draft' | 'Sent' | 'Received' | 'Cancelled'

const FILTERS: Filter[] = ['All', 'Draft', 'Sent', 'Received', 'Cancelled']

const STATUS_TONE: Record<string, string> = {
  Draft: 'bg-hover text-muted',
  Sent: 'bg-info/12 text-info-strong',
  Received: 'bg-success/12 text-success-strong',
  Cancelled: 'bg-error/10 text-error',
}

const BORDER_TONE: Record<string, string> = {
  Draft: 'border-l-line-strong',
  Sent: 'border-l-info',
  Received: 'border-l-success',
  Cancelled: 'border-l-error',
}

// A line being written. Kept as strings so a half-typed number does not
// become NaN while the user is still typing it.
type Line = { materialID: string; quantity: string; rate: string }

const BLANK_LINE: Line = { materialID: '', quantity: '', rate: '' }

const todayISO = () => new Date().toISOString().slice(0, 10)

export default function PurchaseOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [materials, setMaterials] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [filter, setFilter] = useState<Filter>('All')
  const [search, setSearch] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState({
    supplierID: '',
    orderDate: todayISO(),
    expectedDate: '',
    notes: '',
  })
  const [lines, setLines] = useState<Line[]>([{ ...BLANK_LINE }])
  const [formError, setFormError] = useState<string | null>(null)

  const [detail, setDetail] = useState<Order | null>(null)
  const [confirm, setConfirm] = useState<{ order: Order; action: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const [toast, setToast] = useState<Toast | null>(null)
  const showToast = (text: string, tone: Toast['tone'] = 'success') => setToast({ text, tone })

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  const load = (quiet = false) => {
    if (!quiet) setLoading(true)
    api
      .get<Order[]>('/api/purchaseorders')
      .then((res) => {
        setOrders(res.data)
        setListError(null)
      })
      .catch((err) => setListError(errorMessage(err, 'Could not load purchase orders.')))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    api
      .get<Supplier[]>('/api/suppliers')
      .then((r) => setSuppliers(r.data.filter((s) => s.status === 'Active')))
      .catch(() => setSuppliers([]))
    api
      .get<Material[]>('/api/materials')
      .then((r) => setMaterials(r.data.filter((m) => m.status === 'Active')))
      .catch(() => setMaterials([]))
  }, [])

  const counts = useMemo(
    () => ({
      All: orders.length,
      Draft: orders.filter((o) => o.status === 'Draft').length,
      Sent: orders.filter((o) => o.status === 'Sent').length,
      Received: orders.filter((o) => o.status === 'Received').length,
      Cancelled: orders.filter((o) => o.status === 'Cancelled').length,
    }),
    [orders],
  )

  // What is still out with suppliers and not yet in the store.
  const outstanding = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'Draft' || o.status === 'Sent')
        .reduce((sum, o) => sum + o.total, 0),
    [orders],
  )

  const visible = useMemo(() => {
    let list = filter === 'All' ? orders : orders.filter((o) => o.status === filter)

    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((o) =>
        [o.poNumber, o.supplierName, ...o.items.map((i) => i.materialName)].some((v) =>
          v?.toLowerCase().includes(q),
        ),
      )
    }

    return list
  }, [orders, filter, search])

  // The total while the order is being written. The server works out the one
  // that counts; this is only so the figure moves as the lines are typed.
  const draftTotal = useMemo(
    () => lines.reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.rate) || 0), 0),
    [lines],
  )

  function openAdd() {
    setEditingId(null)
    setForm({ supplierID: '', orderDate: todayISO(), expectedDate: '', notes: '' })
    setLines([{ ...BLANK_LINE }])
    setFormError(null)
    setFormOpen(true)
  }

  function openEdit(order: Order) {
    setEditingId(order.purchaseOrderID)
    setForm({
      supplierID: String(order.supplierID ?? ''),
      orderDate: order.orderDate,
      expectedDate: order.expectedDate ?? '',
      notes: order.notes ?? '',
    })
    setLines(
      order.items.map((i) => ({
        materialID: String(i.materialID),
        quantity: String(i.quantity),
        rate: String(i.rate),
      })),
    )
    setFormError(null)
    setDetail(null)
    setFormOpen(true)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (busy) return

    const items = lines
      .filter((l) => l.materialID && l.quantity)
      .map((l) => ({
        materialID: Number(l.materialID),
        quantity: Number(l.quantity),
        rate: Number(l.rate || 0),
      }))

    if (items.length === 0) {
      setFormError('Add at least one material to the order.')
      return
    }

    setFormError(null)
    setBusy(true)

    const payload = {
      supplierID: Number(form.supplierID),
      orderDate: form.orderDate,
      expectedDate: form.expectedDate || null,
      notes: form.notes || null,
      items,
    }

    try {
      if (editingId === null) {
        const { data } = await api.post<Order>('/api/purchaseorders', payload)
        showToast(`${data.poNumber} drafted.`)
      } else {
        await api.put(`/api/purchaseorders/${editingId}`, payload)
        showToast('Order updated.')
      }
      setFormOpen(false)
      load(true)
    } catch (err) {
      setFormError(errorMessage(err, 'Could not save the order.'))
    } finally {
      setBusy(false)
    }
  }

  async function act(order: Order, action: string) {
    if (busy) return
    setBusy(true)
    try {
      if (action === 'delete') {
        const { data } = await api.delete<{ pendingApproval?: boolean }>(
          `/api/purchaseorders/${order.purchaseOrderID}`,
        )
        showToast(data?.pendingApproval ? 'Sent for approval.' : 'Draft deleted.', 'warn')
      } else {
        await api.post(`/api/purchaseorders/${order.purchaseOrderID}/${action}`)
        showToast(
          action === 'receive'
            ? `${order.poNumber} received into stock.`
            : action === 'send'
              ? `${order.poNumber} marked as sent.`
              : `${order.poNumber} cancelled.`,
          action === 'cancel' ? 'warn' : 'success',
        )
      }
      setConfirm(null)
      setDetail(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not update the order.'), 'error')
      setConfirm(null)
    } finally {
      setBusy(false)
    }
  }

  const unitOf = (materialID: string) =>
    materials.find((m) => String(m.materialID) === materialID)?.unit ?? ''

  return (
    <AppLayout title="Purchase Orders">
      {/* Filters */}
      <div className="mb-[18px] flex flex-wrap gap-2.5">
        {FILTERS.map((key) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={[
              'inline-flex items-center gap-2 rounded-full border px-[18px] py-[9px] text-[13.5px] font-semibold transition',
              filter === key
                ? 'border-brand bg-brand text-white'
                : 'border-line bg-card text-muted hover:border-brand hover:text-brand',
            ].join(' ')}
          >
            {key}
            <span
              className={[
                'rounded-full px-2 py-px text-[11.5px] font-bold',
                filter === key ? 'bg-white/25 text-white' : 'bg-page text-muted',
              ].join(' ')}
            >
              {counts[key]}
            </span>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="mb-5 flex flex-wrap items-stretch gap-3.5 sm:items-center">
        <div className="flex min-w-[240px] flex-1 items-center gap-2.5 rounded-[10px] border border-line bg-card px-4">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order number, supplier or material..."
            autoComplete="off"
            className="flex-1 bg-transparent py-[13px] text-[14.5px] text-ink outline-none placeholder:text-subtle"
          />
        </div>

        <button
          onClick={openAdd}
          className="flex items-center justify-center gap-2 rounded-[10px] bg-brand px-[22px] py-[13px] text-[14.5px] font-semibold text-white transition hover:-translate-y-px hover:bg-brand-dark"
        >
          <Plus size={18} strokeWidth={2.5} />
          New Order
        </button>
      </div>

      {outstanding > 0 && (
        <div className="mb-5 rounded-card border border-line bg-card px-5 py-3.5 text-sm">
          <span className="text-muted">On order, not yet received: </span>
          <strong className="font-heading text-base font-extrabold text-ink">
            {moneyFull(outstanding)}
          </strong>
          <span className="ml-1.5 text-muted">({amountInWords(outstanding)})</span>
        </div>
      )}

      {listError && (
        <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
          {listError}
        </div>
      )}

      {loading ? (
        <SkeletonRows />
      ) : visible.length === 0 ? (
        <EmptyState
          Icon={ClipboardList}
          title={orders.length === 0 ? 'No purchase orders yet' : 'Nothing matches your filters'}
          text={
            orders.length === 0
              ? 'Draft an order to a supplier, then receive it to bring the material into stock.'
              : 'Try another status or search.'
          }
        />
      ) : (
        <div className="flex flex-col gap-3.5">
          {visible.map((o) => (
            <div
              key={o.purchaseOrderID}
              className={[
                'rounded-card border border-l-4 border-line bg-card px-5 py-[18px]',
                BORDER_TONE[o.status] ?? 'border-l-line',
              ].join(' ')}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <button onClick={() => setDetail(o)} className="min-w-0 flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-heading text-base font-extrabold text-ink">
                      {o.poNumber}
                    </span>
                    <span
                      className={`rounded-full px-[11px] py-[3px] text-[10.5px] font-bold ${
                        STATUS_TONE[o.status] ?? 'bg-hover text-muted'
                      }`}
                    >
                      {o.status}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-3.5 text-[12.5px] text-muted">
                    <span>
                      <strong className="font-semibold text-ink">{o.supplierName}</strong>
                    </span>
                    <span>
                      {o.itemCount} item{o.itemCount === 1 ? '' : 's'}
                    </span>
                    <span>Ordered {asDate(o.orderDate)}</span>
                    {o.expectedDate && <span>Due {asDate(o.expectedDate)}</span>}
                  </div>

                  {o.status === 'Received' && o.receivedByName && (
                    <div className="mt-1.5 text-[12.5px] text-success-strong">
                      Received by {o.receivedByName}
                    </div>
                  )}
                </button>

                <div className="shrink-0 text-right">
                  <div className="font-heading text-lg font-extrabold text-ink">
                    {moneyShort(o.total)}
                  </div>
                  <div className="text-xs text-muted">{moneyFull(o.total)}</div>
                </div>
              </div>

              {/* Which buttons appear is the server's answer, not the screen's
                  guess, so the rules live in one place. */}
              {(o.canSend || o.canReceive || o.canCancel || o.canEdit) && (
                <div className="mt-3.5 flex flex-wrap gap-2 border-t border-line pt-3.5">
                  {o.canSend && (
                    <button
                      onClick={() => act(o, 'send')}
                      disabled={busy}
                      className="rounded-[10px] border border-info/35 bg-card px-4 py-2 text-[13px] font-semibold text-info transition hover:bg-info/10 disabled:opacity-60"
                    >
                      Mark as sent
                    </button>
                  )}
                  {o.canReceive && (
                    <button
                      onClick={() => setConfirm({ order: o, action: 'receive' })}
                      disabled={busy}
                      className="rounded-[10px] bg-brand px-4 py-2 text-[13px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
                    >
                      Receive into stock
                    </button>
                  )}
                  {o.canEdit && (
                    <button
                      onClick={() => openEdit(o)}
                      className="rounded-[10px] border border-line bg-card px-4 py-2 text-[13px] font-semibold text-ink transition hover:border-brand hover:text-brand"
                    >
                      Edit
                    </button>
                  )}
                  {o.canCancel && (
                    <button
                      onClick={() => setConfirm({ order: o, action: 'cancel' })}
                      disabled={busy}
                      className="rounded-[10px] border border-line bg-card px-4 py-2 text-[13px] font-semibold text-muted transition hover:border-error hover:text-error disabled:opacity-60"
                    >
                      Cancel
                    </button>
                  )}
                  {o.status === 'Draft' && (
                    <button
                      onClick={() => setConfirm({ order: o, action: 'delete' })}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-muted transition hover:text-error disabled:opacity-60"
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Detail */}
      <Modal
        open={detail !== null}
        title={detail ? `${detail.poNumber} \u00b7 ${detail.supplierName}` : ''}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <>
            <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-muted">
              <span>
                Ordered <strong className="text-ink">{asDate(detail.orderDate)}</strong>
              </span>
              {detail.expectedDate && (
                <span>
                  Expected <strong className="text-ink">{asDate(detail.expectedDate)}</strong>
                </span>
              )}
              <span>
                Drafted by <strong className="text-ink">{detail.createdByName}</strong>
              </span>
            </div>

            <div className="mb-4 overflow-hidden rounded-[10px] border border-line">
              {detail.items.map((i, index) => (
                <div
                  key={i.itemID}
                  className={[
                    'flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13.5px]',
                    index % 2 ? 'bg-page' : 'bg-card',
                  ].join(' ')}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{i.materialName}</span>
                    <span className="text-xs text-muted">
                      {i.quantity} {i.unit} &times; {moneyFull(i.rate)}
                    </span>
                  </span>
                  <strong className="shrink-0 font-semibold text-ink">
                    {moneyFull(i.lineTotal)}
                  </strong>
                </div>
              ))}

              <div className="flex items-center justify-between gap-3 border-t border-line bg-brand-soft px-3.5 py-3">
                <span className="text-[13.5px] font-bold text-ink">Total</span>
                <strong className="font-heading text-base font-extrabold text-brand">
                  {moneyFull(detail.total)}
                </strong>
              </div>
            </div>

            {detail.notes && (
              <p className="mb-4 text-[13px] text-muted italic">"{detail.notes}"</p>
            )}

            <button
              onClick={() => setDetail(null)}
              className="w-full rounded-[10px] border border-line py-2.5 text-sm font-semibold text-muted transition hover:bg-hover hover:text-ink"
            >
              Close
            </button>
          </>
        )}
      </Modal>

      {/* Confirm an action that cannot be undone */}
      {confirm && (
        <div
          onClick={() => setConfirm(null)}
          className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/50 p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-card bg-card px-7 py-8 text-center"
          >
            <span
              className={[
                'mx-auto mb-[18px] flex h-16 w-16 items-center justify-center rounded-full',
                confirm.action === 'receive'
                  ? 'bg-brand-soft text-brand'
                  : 'bg-error/10 text-error',
              ].join(' ')}
            >
              {confirm.action === 'receive' ? <Package size={30} /> : <X size={30} />}
            </span>

            <h3 className="mb-2.5 font-heading text-[19px] font-bold text-ink">
              {confirm.action === 'receive'
                ? 'Receive this order into stock?'
                : confirm.action === 'cancel'
                  ? 'Cancel this order?'
                  : 'Delete this draft?'}
            </h3>

            <p className="mb-6 text-sm leading-relaxed text-muted">
              {confirm.action === 'receive' ? (
                <>
                  <strong className="text-ink">{confirm.order.itemCount} material(s)</strong> worth{' '}
                  <strong className="text-ink">{moneyFull(confirm.order.total)}</strong> will be
                  taken into stock at the rates on this order, against{' '}
                  {confirm.order.supplierName}. This cannot be undone from here &mdash; it would
                  have to be reversed on each material.
                </>
              ) : confirm.action === 'cancel' ? (
                <>
                  {confirm.order.poNumber} will be closed without any material coming in. The
                  order stays on record.
                </>
              ) : (
                <>
                  {confirm.order.poNumber} was never sent, so it will be removed entirely.
                </>
              )}
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setConfirm(null)}
                className="flex-1 rounded-[10px] bg-page py-3 text-[14.5px] font-semibold text-muted transition hover:bg-hover"
              >
                Go back
              </button>
              <button
                onClick={() => act(confirm.order, confirm.action)}
                disabled={busy}
                className={[
                  'flex-1 rounded-[10px] py-3 text-[14.5px] font-bold text-white transition disabled:opacity-60',
                  confirm.action === 'receive'
                    ? 'bg-brand hover:bg-brand-dark'
                    : 'bg-error hover:brightness-90',
                ].join(' ')}
              >
                {busy
                  ? 'Working...'
                  : confirm.action === 'receive'
                    ? 'Receive'
                    : confirm.action === 'cancel'
                      ? 'Cancel order'
                      : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Draft or edit an order */}
      <Modal
        open={formOpen}
        title={editingId === null ? 'New purchase order' : 'Edit order'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={save}>
          {formError && (
            <div className="mb-4 rounded-[10px] border border-error/25 bg-error/8 px-3.5 py-2.5 text-sm text-error">
              {formError}
            </div>
          )}

          <div className="mb-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Supplier" required>
                <select
                  value={form.supplierID}
                  onChange={(e) => setForm({ ...form, supplierID: e.target.value })}
                  required
                  className={inputClass}
                >
                  <option value="">Select a supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.supplierID} value={s.supplierID}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Order date" required>
              <input
                type="date"
                value={form.orderDate}
                onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
                required
                className={inputClass}
              />
            </Field>

            <Field label="Expected delivery">
              <input
                type="date"
                value={form.expectedDate}
                min={form.orderDate}
                onChange={(e) => setForm({ ...form, expectedDate: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>

          <div className="mb-2 text-[11px] font-bold tracking-[0.5px] text-muted">MATERIALS</div>

          <div className="mb-3 flex flex-col gap-2.5">
            {lines.map((line, index) => {
              const lineTotal = (Number(line.quantity) || 0) * (Number(line.rate) || 0)

              return (
                <div
                  key={index}
                  className="rounded-[10px] border border-line bg-page p-3"
                >
                  <div className="grid gap-2.5 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
                    <select
                      value={line.materialID}
                      onChange={(e) =>
                        setLines((l) =>
                          l.map((x, i) =>
                            i === index ? { ...x, materialID: e.target.value } : x,
                          ),
                        )
                      }
                      className={inputClass}
                    >
                      <option value="">Material</option>
                      {materials.map((m) => (
                        <option key={m.materialID} value={m.materialID}>
                          {m.name} ({m.unit})
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={line.quantity}
                      onChange={(e) =>
                        setLines((l) =>
                          l.map((x, i) => (i === index ? { ...x, quantity: e.target.value } : x)),
                        )
                      }
                      placeholder={unitOf(line.materialID) || 'Qty'}
                      className={inputClass}
                    />

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={line.rate}
                      onChange={(e) =>
                        setLines((l) =>
                          l.map((x, i) => (i === index ? { ...x, rate: e.target.value } : x)),
                        )
                      }
                      placeholder="Rate"
                      className={inputClass}
                    />

                    <button
                      type="button"
                      onClick={() => setLines((l) => l.filter((_, i) => i !== index))}
                      disabled={lines.length === 1}
                      aria-label="Remove line"
                      className="flex h-[42px] w-[42px] items-center justify-center rounded-[10px] border border-line bg-card text-muted transition hover:border-error hover:text-error disabled:opacity-40"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {lineTotal > 0 && (
                    <div className="mt-2 text-right text-[12.5px] font-semibold text-muted">
                      {moneyFull(lineTotal)}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => setLines((l) => [...l, { ...BLANK_LINE }])}
            className="mb-4 inline-flex items-center gap-1.5 rounded-[10px] border border-dashed border-line-strong bg-card px-3.5 py-2 text-[13px] font-semibold text-muted transition hover:border-brand hover:text-brand"
          >
            <Plus size={15} strokeWidth={2.5} />
            Add material
          </button>

          <div className="mb-4 flex items-center justify-between rounded-[10px] bg-brand-soft px-4 py-3">
            <span className="text-sm font-bold text-ink">Total</span>
            <strong className="font-heading text-base font-extrabold text-brand">
              {moneyFull(draftTotal)}
            </strong>
          </div>

          <Field label="Notes">
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              maxLength={255}
              placeholder="Delivery instructions, terms"
              className={inputClass}
            />
          </Field>

          <p className="mt-3 text-xs text-subtle">
            Saving this writes a draft. Nothing enters stock until the order is received.
          </p>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-[10px] border border-line px-4 py-2 text-sm text-muted transition hover:bg-hover hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-[10px] bg-brand px-5 py-2 text-sm font-medium text-white transition hover:bg-brand-dark disabled:opacity-60"
            >
              {busy ? 'Saving...' : editingId === null ? 'Save draft' : 'Save changes'}
            </button>
          </div>
        </form>
      </Modal>

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}
