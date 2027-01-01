import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Clock,
  Minus,
  Package,
  PackageX,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react'
import AppLayout from '../components/AppLayout'
import Modal from '../components/Modal'
import {
  ConfirmDelete,
  EmptyState,
  Field,
  StatCards,
  ToastBox,
  amountInWords,
  inputClass,
  moneyFull,
  moneyShort,
  type StatCard,
  type Toast,
} from '../components/ListUI'
import { SkeletonCards } from '../components/Skeleton'
import { api, errorMessage } from '../lib/api'

type Material = {
  materialID: number
  name: string
  category: string
  unit: string
  lowStockThreshold: number
  status: string
  currentStock: number
  isLowStock: boolean
  isOutOfStock: boolean
  lastRate: number
  avgCost: number
  stockValue: number
  lastMovement: string | null
}

type SupplierOption = {
  supplierID: number
  name: string
  status: string
}

type StockTarget = {
  projectID: number
  title: string
  phases: { phaseID: number; name: string }[]
}

type StockFilter = 'All' | 'Low' | 'Out'

const BLANK = { name: '', category: '', unit: '', lowStockThreshold: '0', status: 'Active' }

// Quantities are counted in bags and tons, so a whole number stays whole and
// a part shows only the digits it needs.
const qty = (value: number) =>
  value === Math.floor(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '')

export default function MaterialsPage() {
  const navigate = useNavigate()

  const [materials, setMaterials] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [stockFilter, setStockFilter] = useState<StockFilter>('All')
  const [categoryFilter, setCategoryFilter] = useState('All')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(BLANK)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Stock movement. One dialog serves both ways; which one is in `moving`.
  const [moving, setMoving] = useState<{ material: Material; type: 'Restock' | 'Issue' } | null>(null)
  const [moveForm, setMoveForm] = useState({
    quantity: '',
    rate: '',
    supplierID: '',
    projectID: '',
    phaseID: '',
    note: '',
  })
  const [moveError, setMoveError] = useState<string | null>(null)
  const [targets, setTargets] = useState<StockTarget[]>([])
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([])

  const [confirmDelete, setConfirmDelete] = useState<Material | null>(null)
  const [busy, setBusy] = useState(false)

  const [toast, setToast] = useState<Toast | null>(null)
  const showToast = (text: string, tone: Toast['tone'] = 'success') => setToast({ text, tone })

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  const load = (quiet = false) => {
    if (!quiet) setLoading(true)
    api
      .get<Material[]>('/api/materials')
      .then((res) => {
        setMaterials(res.data)
        setListError(null)
      })
      .catch((err) => setListError(errorMessage(err, 'Could not load materials.')))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const stats = useMemo(
    () => ({
      total: materials.length,
      low: materials.filter((m) => m.isLowStock).length,
      out: materials.filter((m) => m.isOutOfStock).length,
      // What the stock on hand is worth, at what it actually cost.
      value: materials.reduce((sum, m) => sum + m.stockValue, 0),
    }),
    [materials],
  )

  const categories = useMemo(
    () => Array.from(new Set(materials.map((m) => m.category).filter(Boolean))).sort(),
    [materials],
  )

  const filtered = useMemo(() => {
    let list = materials

    if (stockFilter === 'Low') list = list.filter((m) => m.isLowStock)
    if (stockFilter === 'Out') list = list.filter((m) => m.isOutOfStock)
    if (categoryFilter !== 'All') list = list.filter((m) => m.category === categoryFilter)

    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((m) =>
        [m.name, m.category, m.unit].some((v) => v?.toLowerCase().includes(q)),
      )
    }

    return list
  }, [materials, stockFilter, categoryFilter, search])

  function openAdd() {
    setEditingId(null)
    setForm(BLANK)
    setFormError(null)
    setModalOpen(true)
  }

  function openEdit(material: Material) {
    setEditingId(material.materialID)
    setForm({
      name: material.name,
      category: material.category,
      unit: material.unit,
      lowStockThreshold: String(material.lowStockThreshold),
      status: material.status,
    })
    setFormError(null)
    setModalOpen(true)
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    setSaving(true)

    const payload = { ...form, lowStockThreshold: Number(form.lowStockThreshold || 0) }

    try {
      if (editingId === null) {
        await api.post('/api/materials', payload)
        showToast('Material added.')
      } else {
        await api.put(`/api/materials/${editingId}`, payload)
        showToast('Material updated.')
      }
      setModalOpen(false)
      load(true)
    } catch (err) {
      setFormError(errorMessage(err, 'Could not save the material.'))
    } finally {
      setSaving(false)
    }
  }

  async function openMove(material: Material, type: 'Restock' | 'Issue') {
    setMoveError(null)
    setMoveForm({
      quantity: '',
      rate: '',
      supplierID: '',
      projectID: '',
      phaseID: '',
      note: '',
    })
    setMoving({ material, type })

    if (type === 'Issue' && targets.length === 0) {
      try {
        const res = await api.get<StockTarget[]>('/api/materials/targets')
        setTargets(res.data)
      } catch {
        setTargets([])
      }
    }

    // Suppliers are only offered for a delivery coming in. A user without
    // permission to see them simply gets no list, and the delivery is still
    // recorded without one.
    if (type === 'Restock' && suppliers.length === 0) {
      try {
        const res = await api.get<SupplierOption[]>('/api/suppliers')
        setSuppliers(res.data.filter((x) => x.status === 'Active'))
      } catch {
        setSuppliers([])
      }
    }
  }

  async function handleMove(event: FormEvent) {
    event.preventDefault()
    if (!moving || busy) return

    setMoveError(null)
    setBusy(true)

    try {
      if (moving.type === 'Restock') {
        await api.post(`/api/materials/${moving.material.materialID}/restock`, {
          quantity: Number(moveForm.quantity),
          rate: Number(moveForm.rate || 0),
          supplierID: moveForm.supplierID ? Number(moveForm.supplierID) : null,
          note: moveForm.note || null,
        })
        showToast(`Took in ${moveForm.quantity} ${moving.material.unit}.`)
      } else {
        await api.post(`/api/materials/${moving.material.materialID}/issue`, {
          quantity: Number(moveForm.quantity),
          projectID: Number(moveForm.projectID),
          phaseID: moveForm.phaseID ? Number(moveForm.phaseID) : null,
          note: moveForm.note || null,
        })
        showToast(`Issued ${moveForm.quantity} ${moving.material.unit}.`, 'warn')
      }

      setMoving(null)
      load(true)
    } catch (err) {
      setMoveError(errorMessage(err, 'Could not record the movement.'))
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(material: Material) {
    if (busy) return
    setBusy(true)
    try {
      const res = await api.delete<{ pendingApproval?: boolean }>(
        `/api/materials/${material.materialID}`,
      )

      if (res.data?.pendingApproval) {
        showToast('Sent for approval.', 'warn')
      } else {
        showToast('Material deleted.', 'error')
      }

      setConfirmDelete(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not delete the material.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const statCards: StatCard<StockFilter>[] = [
    { key: 'All', label: 'Total Materials', value: stats.total, Icon: Package, tone: 'brand' },
    { key: 'Low', label: 'Low Stock', value: stats.low, Icon: AlertTriangle, tone: 'warn' },
    { key: 'Out', label: 'Out of Stock', value: stats.out, Icon: PackageX, tone: 'error' },
  ]

  const chosenProject = targets.find((t) => String(t.projectID) === moveForm.projectID)

  return (
    <AppLayout title="Materials">
      <StatCards
        cards={statCards}
        active={stockFilter}
        onPick={setStockFilter}
        loading={loading}
        extra={
          <div className="flex flex-col items-center gap-2 rounded-card border-2 border-line bg-card p-3.5 text-center sm:flex-row sm:gap-4 sm:px-5 sm:py-4 sm:text-left">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-purple/10 text-purple sm:h-[46px] sm:w-[46px]">
              <Wallet className="h-[18px] w-[18px] sm:h-[22px] sm:w-[22px]" />
            </span>
            <span className="min-w-0">
              <span className="block font-heading text-[18px] leading-none font-extrabold text-ink">
                {loading ? '' : moneyShort(stats.value)}
              </span>
              <span className="mt-0.5 block text-xs text-muted sm:text-[12.5px]">
                Inventory Value (at cost)
              </span>
              {!loading && stats.value > 0 && (
                <span className="mt-1 hidden text-xs font-semibold text-ink lg:block">
                  {moneyFull(stats.value)}{' '}
                  <span className="font-normal text-muted">({amountInWords(stats.value)})</span>
                </span>
              )}
            </span>
          </div>
        }
      />

      {/* Toolbar */}
      <div className="mb-6 flex flex-wrap items-stretch gap-3.5 sm:items-center">
        <div className="flex min-w-[240px] flex-1 items-center gap-2.5 rounded-[10px] border border-line bg-card px-4">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by material name or category..."
            autoComplete="off"
            className="flex-1 bg-transparent py-[13px] text-[14.5px] text-ink outline-none placeholder:text-subtle"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-w-[180px] rounded-[10px] border border-line bg-card px-4 py-[13px] text-sm font-medium text-ink outline-none focus:border-brand"
        >
          <option value="All">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <button
          onClick={openAdd}
          className="flex items-center justify-center gap-2 rounded-[10px] bg-brand px-[22px] py-[13px] text-[14.5px] font-semibold text-white transition hover:-translate-y-px hover:bg-brand-dark"
        >
          <Plus size={18} strokeWidth={2.5} />
          Add Material
        </button>
      </div>

      {listError && (
        <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">{listError}</div>
      )}

      {/* Cards */}
      {loading ? (
        <SkeletonCards />
      ) : filtered.length === 0 ? (
        <EmptyState
          Icon={Package}
          title={materials.length === 0 ? 'No materials yet' : 'No materials match your filters'}
          text={
            materials.length === 0
              ? 'Add your first material to start tracking stock.'
              : 'Try adjusting your search or filters.'
          }
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
          {filtered.map((m) => (
            <div
              key={m.materialID}
              className={[
                'relative flex flex-col rounded-card border bg-card px-[22px] pt-[22px] pb-[18px] transition',
                'hover:-translate-y-[3px] hover:shadow-lg',
                m.isOutOfStock ? 'border-error' : m.isLowStock ? 'border-line-strong' : 'border-line',
              ].join(' ')}
            >
              {(m.isLowStock || m.isOutOfStock) && (
                <span
                  className={[
                    'absolute -top-[11px] left-5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-white',
                    m.isOutOfStock ? 'bg-error' : 'bg-muted',
                  ].join(' ')}
                >
                  <AlertTriangle size={12} strokeWidth={2.5} />
                  {m.isOutOfStock ? 'Out of Stock' : 'Low Stock'}
                </span>
              )}

              <div className="mb-3.5 flex items-start justify-between gap-2">
                <h4 className="font-heading text-base leading-snug font-bold text-ink">{m.name}</h4>
                <span className="shrink-0 rounded-full bg-brand-soft px-3 py-[3px] text-[11px] font-bold tracking-[0.4px] text-brand uppercase">
                  {m.unit}
                </span>
              </div>

              <div className="mb-3.5 border-b border-line pt-3 pb-3.5 text-center">
                <div
                  className={[
                    'font-heading text-[36px] leading-none font-extrabold',
                    m.isOutOfStock ? 'text-error' : 'text-brand',
                  ].join(' ')}
                >
                  {qty(m.currentStock)}
                </div>
                <div className="mt-1.5 text-[13px] text-muted">{m.unit} in stock</div>
              </div>

              <div className="mb-3.5 flex flex-col gap-2 text-[13.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-muted">Avg Cost</span>
                  <strong className="font-semibold text-brand">
                    {m.avgCost > 0 ? `${moneyFull(m.avgCost)} / ${m.unit}` : '\u2014'}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted">Stock Value</span>
                  <strong className="font-semibold text-ink">{moneyFull(m.stockValue)}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted">Min Alert</span>
                  <strong className="font-semibold text-ink">
                    {m.lowStockThreshold} {m.unit}
                  </strong>
                </div>
              </div>

              <div className="mb-3 grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => openMove(m, 'Issue')}
                  disabled={m.currentStock <= 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-error/10 py-[11px] text-sm font-semibold text-error transition hover:brightness-95 disabled:opacity-50"
                >
                  <Minus size={16} strokeWidth={2.5} />
                  Issue
                </button>
                <button
                  onClick={() => openMove(m, 'Restock')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-success/12 py-[11px] text-sm font-semibold text-success transition hover:brightness-95"
                >
                  <Plus size={16} strokeWidth={2.5} />
                  Restock
                </button>
              </div>

              <div className="mt-auto flex justify-between border-t border-line pt-3">
                <button
                  onClick={() => navigate(`/materials/${m.materialID}/history`)}
                  className="inline-flex items-center gap-1.5 p-1.5 text-[13px] font-medium text-muted transition hover:text-ink"
                >
                  <Clock size={15} />
                  History
                </button>
                <button
                  onClick={() => openEdit(m)}
                  className="inline-flex items-center gap-1.5 p-1.5 text-[13px] font-medium text-muted transition hover:text-ink"
                >
                  <Pencil size={15} />
                  Edit
                </button>
                <button
                  onClick={() => setConfirmDelete(m)}
                  className="inline-flex items-center gap-1.5 p-1.5 text-[13px] font-medium text-muted transition hover:text-error"
                >
                  <Trash2 size={15} />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <p className="mt-4 text-sm text-subtle">{filtered.length} material(s)</p>
      )}

      {confirmDelete && (
        <ConfirmDelete
          question="Delete this material?"
          name={confirmDelete.name}
          note="will be permanently deleted. A material that has stock movements cannot be deleted; mark it inactive instead."
          busy={busy}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => handleDelete(confirmDelete)}
        />
      )}

      {/* Stock in or out */}
      <Modal
        open={moving !== null}
        title={
          moving === null
            ? ''
            : `${moving.type === 'Restock' ? 'Restock' : 'Issue'} ${moving.material.name}`
        }
        onClose={() => setMoving(null)}
      >
        {moving && (
          <form onSubmit={handleMove}>
            {moveError && (
              <div className="mb-4 rounded-[10px] border border-error/25 bg-error/8 px-3.5 py-2.5 text-sm text-error">
                {moveError}
              </div>
            )}

            <p className="mb-4 text-sm text-muted">
              In stock now:{' '}
              <strong className="text-ink">
                {qty(moving.material.currentStock)} {moving.material.unit}
              </strong>
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`Quantity (${moving.material.unit})`} required>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={moveForm.quantity}
                  onChange={(e) => setMoveForm({ ...moveForm, quantity: e.target.value })}
                  required
                  autoFocus
                  className={inputClass}
                />
              </Field>

              {moving.type === 'Restock' ? (
                <Field label={`Rate per ${moving.material.unit} (Rs.)`} required>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={moveForm.rate}
                    onChange={(e) => setMoveForm({ ...moveForm, rate: e.target.value })}
                    required
                    className={inputClass}
                  />
                </Field>
              ) : (
                <Field label="Project" required>
                  <select
                    value={moveForm.projectID}
                    onChange={(e) =>
                      setMoveForm({ ...moveForm, projectID: e.target.value, phaseID: '' })
                    }
                    required
                    className={inputClass}
                  >
                    <option value="">Select a project</option>
                    {targets.map((t) => (
                      <option key={t.projectID} value={t.projectID}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              {moving.type === 'Restock' && suppliers.length > 0 && (
                <div className="sm:col-span-2">
                  <Field label="Supplier">
                    <select
                      value={moveForm.supplierID}
                      onChange={(e) => setMoveForm({ ...moveForm, supplierID: e.target.value })}
                      className={inputClass}
                    >
                      <option value="">Not recorded</option>
                      {suppliers.map((x) => (
                        <option key={x.supplierID} value={x.supplierID}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}

              {moving.type === 'Issue' && (
                <div className="sm:col-span-2">
                  <Field label="Phase">
                    <select
                      value={moveForm.phaseID}
                      onChange={(e) => setMoveForm({ ...moveForm, phaseID: e.target.value })}
                      disabled={!chosenProject}
                      className={inputClass}
                    >
                      <option value="">
                        {chosenProject ? 'Not tied to a phase' : 'Choose a project first'}
                      </option>
                      {chosenProject?.phases.map((p) => (
                        <option key={p.phaseID} value={p.phaseID}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}

              <div className="sm:col-span-2">
                <Field label="Note">
                  <input
                    value={moveForm.note}
                    onChange={(e) => setMoveForm({ ...moveForm, note: e.target.value })}
                    maxLength={255}
                    placeholder={
                      moving.type === 'Restock' ? 'Delivery or bill reference' : 'What it was for'
                    }
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setMoving(null)}
                className="rounded-[10px] border border-line px-4 py-2 text-sm text-muted transition hover:bg-hover hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className={[
                  'rounded-[10px] px-5 py-2 text-sm font-medium text-white transition disabled:opacity-60',
                  moving.type === 'Restock'
                    ? 'bg-success hover:brightness-95'
                    : 'bg-error hover:brightness-95',
                ].join(' ')}
              >
                {busy ? 'Saving...' : moving.type === 'Restock' ? 'Take in stock' : 'Issue stock'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add / edit material */}
      <Modal
        open={modalOpen}
        title={editingId === null ? 'Add material' : 'Edit material'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave}>
          {formError && (
            <div className="mb-4 rounded-[10px] border border-error/25 bg-error/8 px-3.5 py-2.5 text-sm text-error">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Name" required>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  maxLength={100}
                  placeholder="Cement (OPC)"
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Category" required>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                required
                maxLength={50}
                list="acc-material-categories"
                placeholder="Cement"
                className={inputClass}
              />
              <datalist id="acc-material-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>

            <Field label="Unit" required>
              <input
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                required
                maxLength={20}
                placeholder="Bag"
                className={inputClass}
              />
            </Field>

            <Field label="Low stock level">
              <input
                type="number"
                min={0}
                value={form.lowStockThreshold}
                onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                className={inputClass}
              />
            </Field>

            <Field label="Status" required>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className={inputClass}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </Field>
          </div>

          <p className="mt-3 text-xs text-subtle">
            Stock is not set here. It moves only through Restock and Issue, so the figure always
            matches the movements behind it.
            {editingId !== null && ' The unit cannot be changed once stock has moved.'}
          </p>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-[10px] border border-line px-4 py-2 text-sm text-muted transition hover:bg-hover hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-[10px] bg-brand px-5 py-2 text-sm font-medium text-white transition hover:bg-brand-dark disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId === null ? 'Add material' : 'Save changes'}
            </button>
          </div>
        </form>
      </Modal>

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}
