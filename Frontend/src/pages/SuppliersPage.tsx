import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  MapPin,
  Package,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react'
import AppLayout from '../components/AppLayout'
import Modal from '../components/Modal'
import {
  Badge,
  CloseButton,
  ConfirmDelete,
  DetailRow,
  EmptyState,
  Field,
  InfoRow,
  Overlay,
  StatCards,
  ToastBox,
  amountInWords,
  formatDateTime,
  formatPhone,
  initial,
  inputClass,
  moneyFull,
  moneyShort,
  type StatCard,
  type Toast,
} from '../components/ListUI'
import Pagination, { usePagination } from '../components/Pagination'
import { SkeletonCards } from '../components/Skeleton'
import { api, errorMessage } from '../lib/api'

type Supplier = {
  supplierID: number
  name: string
  contactPerson: string | null
  phone: string
  secondaryPhone: string | null
  email: string | null
  address: string | null
  city: string | null
  supplies: string | null
  status: string
  totalPurchased: number
  deliveryCount: number
  lastDelivery: string | null
}

type StatusFilter = 'All' | 'Active' | 'Inactive'

const BLANK = {
  name: '',
  contactPerson: '',
  phone: '',
  secondaryPhone: '',
  email: '',
  address: '',
  city: '',
  supplies: '',
  status: 'Active',
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(BLANK)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [detail, setDetail] = useState<Supplier | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Supplier | null>(null)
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
      .get<Supplier[]>('/api/suppliers')
      .then((res) => {
        setSuppliers(res.data)
        setListError(null)
      })
      .catch((err) => setListError(errorMessage(err, 'Could not load suppliers.')))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const stats = useMemo(
    () => ({
      total: suppliers.length,
      active: suppliers.filter((s) => s.status === 'Active').length,
      inactive: suppliers.filter((s) => s.status !== 'Active').length,
      purchased: suppliers.reduce((sum, s) => sum + s.totalPurchased, 0),
    }),
    [suppliers],
  )

  const filtered = useMemo(() => {
    let list = suppliers

    if (statusFilter === 'Active') list = list.filter((s) => s.status === 'Active')
    if (statusFilter === 'Inactive') list = list.filter((s) => s.status !== 'Active')

    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((s) =>
        [s.name, s.contactPerson, s.phone, s.city, s.supplies].some((v) =>
          v?.toLowerCase().includes(q),
        ),
      )
    }

    return list
  }, [suppliers, statusFilter, search])

  const paging = usePagination(filtered, {
    resetKey: `${search}|${statusFilter}`,
    getId: (s) => s.supplierID,
  })

  function openAdd() {
    setEditingId(null)
    setForm(BLANK)
    setFormError(null)
    setModalOpen(true)
  }

  function openEdit(supplier: Supplier) {
    setEditingId(supplier.supplierID)
    setForm({
      name: supplier.name,
      contactPerson: supplier.contactPerson ?? '',
      phone: supplier.phone,
      secondaryPhone: supplier.secondaryPhone ?? '',
      email: supplier.email ?? '',
      address: supplier.address ?? '',
      city: supplier.city ?? '',
      supplies: supplier.supplies ?? '',
      status: supplier.status,
    })
    setFormError(null)
    setDetail(null)
    setModalOpen(true)
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    setSaving(true)

    try {
      if (editingId === null) {
        await api.post('/api/suppliers', form)
        showToast('Supplier added.')
      } else {
        await api.put(`/api/suppliers/${editingId}`, form)
        showToast('Supplier updated.')
      }
      setModalOpen(false)
      load(true)
    } catch (err) {
      setFormError(errorMessage(err, 'Could not save the supplier.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(supplier: Supplier) {
    if (busy) return
    setBusy(true)
    try {
      const res = await api.delete<{ pendingApproval?: boolean }>(
        `/api/suppliers/${supplier.supplierID}`,
      )

      if (res.data?.pendingApproval) {
        showToast('Sent for approval.', 'warn')
      } else {
        showToast('Supplier deleted.', 'error')
      }

      setConfirmDelete(null)
      setDetail(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not delete the supplier.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const statCards: StatCard<StatusFilter>[] = [
    { key: 'All', label: 'Total Suppliers', value: stats.total, Icon: Truck, tone: 'brand' },
    { key: 'Active', label: 'Active', value: stats.active, Icon: CheckCircle2, tone: 'success' },
    { key: 'Inactive', label: 'Inactive', value: stats.inactive, Icon: XCircle, tone: 'error' },
  ]

  return (
    <AppLayout title="Supplier Management">
      <StatCards
        cards={statCards}
        active={statusFilter}
        onPick={setStatusFilter}
        loading={loading}
        extra={
          <div className="flex flex-col items-center gap-2 rounded-card border-2 border-line bg-card p-3.5 text-center sm:flex-row sm:gap-4 sm:px-5 sm:py-4 sm:text-left">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-purple/10 text-purple sm:h-[46px] sm:w-[46px]">
              <Wallet className="h-[18px] w-[18px] sm:h-[22px] sm:w-[22px]" />
            </span>
            <span className="min-w-0">
              <span className="block font-heading text-[18px] leading-none font-extrabold text-ink">
                {loading ? '' : moneyShort(stats.purchased)}
              </span>
              <span className="mt-0.5 block text-xs text-muted sm:text-[12.5px]">
                Purchased (all suppliers)
              </span>
              {!loading && stats.purchased > 0 && (
                <span className="mt-1 hidden text-xs font-semibold text-ink lg:block">
                  {moneyFull(stats.purchased)}{' '}
                  <span className="font-normal text-muted">
                    ({amountInWords(stats.purchased)})
                  </span>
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
            placeholder="Search by name, contact, city or what they supply..."
            autoComplete="off"
            className="flex-1 bg-transparent py-[13px] text-[14.5px] text-ink outline-none placeholder:text-subtle"
          />
        </div>

        <button
          onClick={openAdd}
          className="flex items-center justify-center gap-2 rounded-[10px] bg-brand px-[22px] py-[13px] text-[14.5px] font-semibold text-white transition hover:-translate-y-px hover:bg-brand-dark"
        >
          <Plus size={18} strokeWidth={2.5} />
          Add Supplier
        </button>
      </div>

      {listError && (
        <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
          {listError}
        </div>
      )}

      {loading ? (
        <SkeletonCards />
      ) : filtered.length === 0 ? (
        <EmptyState
          Icon={Truck}
          title={suppliers.length === 0 ? 'No suppliers yet' : 'No suppliers match your filters'}
          text={
            suppliers.length === 0
              ? 'Add the first supplier to start recording where material comes from.'
              : 'Try adjusting your search or filters.'
          }
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-5">
          {paging.pageItems.map((s) => {
            const isActive = s.status === 'Active'

            return (
              <div
                key={s.supplierID}
                onClick={() => setDetail(s)}
                className={[
                  'group relative cursor-pointer rounded-card border border-line p-4 text-center transition',
                  'sm:px-6 sm:pt-7 sm:pb-6',
                  'hover:-translate-y-[3px] hover:shadow-lg',
                  isActive ? 'bg-card' : 'bg-page opacity-60 hover:opacity-80',
                ].join(' ')}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    openEdit(s)
                  }}
                  aria-label="Edit"
                  className="acc-hover-only absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-[10px] bg-page text-muted opacity-0 transition group-hover:opacity-100 hover:bg-brand hover:text-white"
                >
                  <Pencil size={15} />
                </button>

                <div className="mx-auto mb-3.5 flex h-[72px] w-[72px] items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-dark text-[28px] font-bold text-white">
                  {initial(s.name)}
                </div>

                <h4 className="mb-2.5 font-heading text-[17px] font-bold text-ink">{s.name}</h4>

                <div className="mb-4 flex flex-wrap justify-center gap-1.5">
                  {s.supplies && <Badge>{s.supplies}</Badge>}
                  {!isActive && <Badge tone="error">Inactive</Badge>}
                </div>

                <div className="flex flex-col gap-2 border-t border-line pt-3.5">
                  <InfoRow icon={<Phone size={14} />}>{formatPhone(s.phone)}</InfoRow>
                  {s.city && <InfoRow icon={<MapPin size={14} />}>{s.city}</InfoRow>}
                  {s.deliveryCount > 0 && (
                    <InfoRow icon={<Package size={14} />}>
                      {s.deliveryCount} deliveries &middot; {moneyShort(s.totalPurchased)}
                    </InfoRow>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!loading && filtered.length > 0 && <Pagination {...paging} label="suppliers" />}

      {/* Detail */}
      {detail && (
        <Overlay onClose={() => setDetail(null)}>
          <div className="relative w-full max-w-[460px] rounded-card bg-card px-7 pt-8 pb-7">
            <CloseButton onClick={() => setDetail(null)} />

            <div className="mb-[22px] text-center">
              <div className="mx-auto mb-3.5 flex h-[84px] w-[84px] items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-dark text-[32px] font-bold text-white">
                {initial(detail.name)}
              </div>

              <h3 className="mb-2 font-heading text-xl font-bold text-ink">{detail.name}</h3>

              <div className="flex flex-wrap justify-center gap-1.5">
                {detail.supplies && <Badge>{detail.supplies}</Badge>}
                <Badge tone={detail.status === 'Active' ? 'success' : 'error'}>
                  {detail.status}
                </Badge>
              </div>
            </div>

            <div className="mb-5">
              {detail.contactPerson && (
                <DetailRow label="Contact">{detail.contactPerson}</DetailRow>
              )}
              <DetailRow label="Phone">{formatPhone(detail.phone)}</DetailRow>
              {detail.secondaryPhone && (
                <DetailRow label="Other phone">{formatPhone(detail.secondaryPhone)}</DetailRow>
              )}
              {detail.email && <DetailRow label="Email">{detail.email}</DetailRow>}
              {detail.address && <DetailRow label="Address">{detail.address}</DetailRow>}
              {detail.city && <DetailRow label="City">{detail.city}</DetailRow>}
              <DetailRow label="Deliveries">{detail.deliveryCount}</DetailRow>
              <DetailRow label="Purchased">{moneyFull(detail.totalPurchased)}</DetailRow>
              {detail.lastDelivery && (
                <DetailRow label="Last delivery">{formatDateTime(detail.lastDelivery)}</DetailRow>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => openEdit(detail)}
                className="flex flex-1 items-center justify-center gap-2 rounded-[10px] bg-brand py-2.5 text-sm font-medium text-white transition hover:bg-brand-dark"
              >
                <Pencil size={15} />
                Edit
              </button>
              <button
                onClick={() => setConfirmDelete(detail)}
                className="flex items-center justify-center gap-2 rounded-[10px] border border-line px-4 py-2.5 text-sm text-muted transition hover:border-error hover:text-error"
              >
                <Trash2 size={15} />
                Delete
              </button>
            </div>
          </div>
        </Overlay>
      )}

      {confirmDelete && (
        <ConfirmDelete
          question="Delete this supplier?"
          name={confirmDelete.name}
          note="will be permanently deleted. A supplier with deliveries on record cannot be deleted; set it to Inactive instead."
          busy={busy}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => handleDelete(confirmDelete)}
        />
      )}

      {/* Add / edit */}
      <Modal
        open={modalOpen}
        title={editingId === null ? 'Add supplier' : 'Edit supplier'}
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
              <Field label="Supplier name" required>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  maxLength={100}
                  placeholder="Al-Noor Traders"
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Contact person">
              <input
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                maxLength={50}
                className={inputClass}
              />
            </Field>

            <Field label="What they supply">
              <input
                value={form.supplies}
                onChange={(e) => setForm({ ...form, supplies: e.target.value })}
                maxLength={100}
                placeholder="Cement, Steel"
                className={inputClass}
              />
            </Field>

            <Field label="Phone" required>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
                maxLength={15}
                placeholder="03001234567"
                className={inputClass}
              />
            </Field>

            <Field label="Other phone">
              <input
                value={form.secondaryPhone}
                onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value })}
                maxLength={15}
                className={inputClass}
              />
            </Field>

            <Field label="Email">
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                maxLength={100}
                className={inputClass}
              />
            </Field>

            <Field label="City">
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                maxLength={50}
                className={inputClass}
              />
            </Field>

            <div className="sm:col-span-2">
              <Field label="Address">
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  maxLength={255}
                  className={inputClass}
                />
              </Field>
            </div>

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
              {saving ? 'Saving...' : editingId === null ? 'Add supplier' : 'Save changes'}
            </button>
          </div>
        </form>
      </Modal>

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}
