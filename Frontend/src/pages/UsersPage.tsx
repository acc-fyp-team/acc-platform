import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  AtSign,
  Mail,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users as UsersIcon,
  UserX,
  X,
} from 'lucide-react'
import AppLayout from '../components/AppLayout'
import UserFormModal, { type UserRecord } from '../components/UserFormModal'
import { useAuth } from '../auth/AuthContext'
import { api, errorMessage } from '../lib/api'

type StatusFilter = 'All' | 'Active' | 'Inactive'
type Toast = { text: string; tone: 'success' | 'warn' | 'error' }

const initials = (name: string) => (name || 'U').charAt(0).toUpperCase()

export default function UsersPage() {
  const { user: currentUser } = useAuth()

  const [users, setUsers] = useState<UserRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [roleFilter, setRoleFilter] = useState('All')

  const [formMode, setFormMode] = useState<'add' | 'edit' | null>(null)
  const [formUser, setFormUser] = useState<UserRecord | null>(null)
  const [detailUser, setDetailUser] = useState<UserRecord | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<UserRecord | null>(null)
  const [busy, setBusy] = useState(false)

  const [toast, setToast] = useState<Toast | null>(null)
  const showToast = (text: string, tone: Toast['tone'] = 'success') => setToast({ text, tone })

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  // The whole list is loaded and then filtered here, because the three counters
  // at the top describe every user, not just the ones currently shown.
  const load = (quiet = false) => {
    if (!quiet) setLoading(true)
    api
      .get<UserRecord[]>('/api/users')
      .then((res) => {
        setUsers(res.data)
        setListError(null)
      })
      .catch((err) => setListError(errorMessage(err, 'Could not load users.')))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const myId = currentUser?.userID
  const isSelf = (u: UserRecord) => u.userID === myId

  const stats = useMemo(
    () => ({
      total: users.length,
      active: users.filter((u) => u.isActive).length,
      inactive: users.filter((u) => !u.isActive).length,
    }),
    [users],
  )

  const roles = useMemo(
    () => Array.from(new Set(users.map((u) => u.role).filter(Boolean))).sort(),
    [users],
  )

  const filtered = useMemo(() => {
    let list = [...users]

    if (statusFilter === 'Active') list = list.filter((u) => u.isActive)
    else if (statusFilter === 'Inactive') list = list.filter((u) => !u.isActive)

    if (roleFilter !== 'All') list = list.filter((u) => u.role === roleFilter)

    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((u) =>
        [u.fullName, u.username, u.email, u.role, u.phone, u.secondaryPhone]
          .some((v) => v?.toLowerCase().includes(q)),
      )
    }

    // Your own account first, then inactive accounts last.
    list.sort((a, b) => {
      if (isSelf(a)) return -1
      if (isSelf(b)) return 1
      return (a.isActive ? 0 : 1) - (b.isActive ? 0 : 1)
    })

    return list
  }, [users, statusFilter, roleFilter, search, myId])

  async function handleToggleStatus(u: UserRecord) {
    if (busy) return
    setBusy(true)
    const nowActive = !u.isActive
    try {
      await api.put(`/api/users/${u.userID}`, {
        fullName: u.fullName,
        username: u.username,
        email: u.email,
        role: u.role,
        phone: u.phone,
        secondaryPhone: u.secondaryPhone,
        employeeID: u.employeeID,
        isActive: nowActive,
      })
      showToast(
        `User "${u.fullName}" ${nowActive ? 'enabled' : 'disabled'}.`,
        nowActive ? 'success' : 'warn',
      )
      setDetailUser(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not update status.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(u: UserRecord) {
    if (busy) return
    setBusy(true)
    try {
      await api.delete(`/api/users/${u.userID}`)
      showToast('User deleted.', 'error')
      setConfirmDelete(null)
      setDetailUser(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not delete user.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const statCards = [
    { key: 'All' as const, label: 'Total Users', value: stats.total, Icon: UsersIcon, tone: 'brand' },
    { key: 'Active' as const, label: 'Active', value: stats.active, Icon: UserCheck, tone: 'success' },
    { key: 'Inactive' as const, label: 'Inactive', value: stats.inactive, Icon: UserX, tone: 'error' },
  ]

  const iconTone: Record<string, string> = {
    brand: 'bg-brand-soft text-brand',
    success: 'bg-success/12 text-success',
    error: 'bg-error/10 text-error',
  }

  return (
    <AppLayout title="User Management">
      {/* Counters. Each one is also the status filter. */}
      <div className="mb-[22px] grid grid-cols-3 gap-2.5 sm:gap-[18px]">
        {statCards.map(({ key, label, value, Icon, tone }) => (
          <button
            key={key}
            onClick={() => setStatusFilter(key)}
            className={[
              'flex flex-col items-center gap-2 rounded-card border-2 p-3.5 text-center transition',
              'sm:flex-row sm:gap-4 sm:px-6 sm:py-5 sm:text-left',
              'hover:-translate-y-0.5 hover:shadow-md',
              statusFilter === key
                ? 'border-brand bg-brand-soft'
                : 'border-line bg-card',
            ].join(' ')}
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] sm:h-[52px] sm:w-[52px] sm:rounded-card ${iconTone[tone]}`}
            >
              <Icon className="h-[18px] w-[18px] sm:h-6 sm:w-6" />
            </span>
            <span>
              <span className="block font-heading text-[22px] leading-none font-extrabold text-ink sm:text-[28px]">
                {loading ? '' : value}
              </span>
              <span className="mt-0.5 block text-xs text-muted sm:mt-1 sm:text-[13.5px]">
                {label}
              </span>
            </span>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="mb-6 flex flex-wrap items-stretch gap-3.5 sm:items-center">
        <div className="flex min-w-[240px] flex-1 items-center gap-2.5 rounded-[10px] border border-line bg-card px-4">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, username, email, or role..."
            autoComplete="off"
            className="flex-1 bg-transparent py-[13px] text-[14.5px] text-ink outline-none placeholder:text-subtle"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="min-w-[170px] rounded-[10px] border border-line bg-card px-4 py-[13px] text-sm font-medium text-ink outline-none focus:border-brand"
        >
          <option value="All">All Roles</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <button
          onClick={() => {
            setFormUser(null)
            setFormMode('add')
          }}
          className="flex items-center justify-center gap-2 rounded-[10px] bg-brand px-[22px] py-[13px] text-[14.5px] font-semibold text-white transition hover:-translate-y-px hover:bg-brand-dark"
        >
          <Plus size={18} strokeWidth={2.5} />
          Add User
        </button>
      </div>

      {listError && (
        <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
          {listError}
        </div>
      )}

      {/* Cards */}
      {loading ? (
        <p className="py-16 text-center text-muted">Loading...</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-5 py-[70px] text-center">
          <span className="mb-[18px] flex h-[72px] w-[72px] items-center justify-center rounded-card bg-page text-subtle">
            <UsersIcon size={34} strokeWidth={1.5} />
          </span>
          <h3 className="mb-1.5 text-lg text-ink">
            {users.length === 0 ? 'No users yet' : 'No users match your filters'}
          </h3>
          <p className="text-sm text-muted">
            {users.length === 0
              ? 'Add your first user to get started.'
              : 'Try adjusting your search or filters.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-5">
          {filtered.map((u) => (
            <div
              key={u.userID}
              onClick={() => setDetailUser(u)}
              className={[
                'group relative cursor-pointer rounded-card border border-line p-4 text-center transition',
                'sm:px-6 sm:pt-7 sm:pb-6',
                'hover:-translate-y-[3px] hover:shadow-lg',
                u.isActive ? 'bg-card' : 'bg-page opacity-60 hover:opacity-80',
              ].join(' ')}
            >
              {!isSelf(u) && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setFormUser(u)
                    setFormMode('edit')
                  }}
                  aria-label="Edit"
                  className="acc-hover-only absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-[10px] bg-page text-muted opacity-0 transition group-hover:opacity-100 hover:bg-brand hover:text-white"
                >
                  <Pencil size={15} />
                </button>
              )}

              <div className="mx-auto mb-3.5 flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-brand to-brand-dark text-[28px] font-bold text-white">
                {u.profilePicture ? (
                  <img src={u.profilePicture} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials(u.fullName)
                )}
              </div>

              <h4 className="mb-2.5 font-heading text-[17px] font-bold text-ink">{u.fullName}</h4>

              <div className="mb-4 flex flex-wrap justify-center gap-1.5">
                <Badge gold={isSelf(u)}>{u.role}</Badge>
                {!u.isActive && <Badge tone="error">Inactive</Badge>}
              </div>

              <div className="flex flex-col gap-2 border-t border-line pt-3.5">
                <InfoRow icon={<Mail size={14} />}>{u.email}</InfoRow>
                <InfoRow icon={<AtSign size={14} />}>@{u.username}</InfoRow>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <p className="mt-4 text-sm text-subtle">{filtered.length} user(s)</p>
      )}

      {/* Detail */}
      {detailUser && (
        <Overlay onClose={() => setDetailUser(null)}>
          <div className="relative w-full max-w-[460px] rounded-card bg-card px-7 pt-8 pb-7">
            <button
              onClick={() => setDetailUser(null)}
              aria-label="Close"
              className="absolute top-[18px] right-[18px] flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-page text-muted transition hover:bg-hover"
            >
              <X size={20} strokeWidth={2.5} />
            </button>

            <div className="mb-[22px] text-center">
              <div className="mx-auto mb-3.5 flex h-[84px] w-[84px] items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-brand to-brand-dark text-[32px] font-bold text-white">
                {detailUser.profilePicture ? (
                  <img src={detailUser.profilePicture} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials(detailUser.fullName)
                )}
              </div>
              <h3 className="mb-2.5 font-heading text-[21px] font-bold text-ink">
                {detailUser.fullName}
              </h3>
              <div className="flex flex-wrap justify-center gap-1.5">
                <Badge gold={isSelf(detailUser)}>{detailUser.role}</Badge>
                <Badge tone={detailUser.isActive ? 'success' : 'error'}>
                  {detailUser.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
            </div>

            <div className="mb-[22px] rounded-[10px] bg-page px-[18px] py-2">
              <DetailRow label="Username">@{detailUser.username}</DetailRow>
              <DetailRow label="Email">{detailUser.email}</DetailRow>
              {detailUser.phone && <DetailRow label="Phone">{detailUser.phone}</DetailRow>}
              {detailUser.secondaryPhone && (
                <DetailRow label="Secondary">{detailUser.secondaryPhone}</DetailRow>
              )}
            </div>

            {isSelf(detailUser) ? (
              <p className="mt-4 text-center text-[12.5px] text-muted italic">
                Manage your own profile, username and password from Settings.
              </p>
            ) : (
              <div className="flex gap-2.5">
                <button
                  onClick={() => {
                    setFormUser(detailUser)
                    setFormMode('edit')
                    setDetailUser(null)
                  }}
                  className="flex flex-1 items-center justify-center gap-[7px] rounded-[10px] border border-line bg-card px-2 py-[11px] text-sm font-semibold text-ink transition hover:border-brand hover:text-brand"
                >
                  <Pencil size={16} />
                  Edit
                </button>
                <button
                  onClick={() => handleToggleStatus(detailUser)}
                  disabled={busy}
                  className={[
                    'flex-1 rounded-[10px] border bg-card px-2 py-[11px] text-sm font-semibold transition disabled:opacity-60',
                    detailUser.isActive
                      ? 'border-line-strong text-muted hover:bg-page'
                      : 'border-success/40 text-success hover:bg-success/10',
                  ].join(' ')}
                >
                  {busy ? 'Saving...' : detailUser.isActive ? 'Disable' : 'Enable'}
                </button>
                <button
                  onClick={() => setConfirmDelete(detailUser)}
                  className="flex flex-1 items-center justify-center gap-[7px] rounded-[10px] border border-error/40 bg-card px-2 py-[11px] text-sm font-semibold text-error transition hover:bg-error/10"
                >
                  <Trash2 size={16} />
                  Delete
                </button>
              </div>
            )}
          </div>
        </Overlay>
      )}

      {/* Delete confirmation */}
      {confirmDelete && (
        <Overlay onClose={() => setConfirmDelete(null)}>
          <div className="w-full max-w-[400px] rounded-card bg-card px-7 py-8 text-center">
            <span className="mx-auto mb-[18px] flex h-16 w-16 items-center justify-center rounded-full bg-error/10 text-error">
              <AlertTriangle size={30} />
            </span>
            <h3 className="mb-2.5 font-heading text-[19px] font-bold text-ink">Delete this user?</h3>
            <p className="mb-6 text-sm leading-relaxed text-muted">
              <strong className="text-ink">{confirmDelete.fullName}</strong> will be permanently
              deleted, along with their permissions. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                className="flex-1 rounded-[10px] bg-page py-3 text-[14.5px] font-semibold text-muted transition hover:bg-hover"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(confirmDelete)}
                disabled={busy}
                className="flex-1 rounded-[10px] bg-error py-3 text-[14.5px] font-semibold text-white transition hover:brightness-90 disabled:opacity-60"
              >
                {busy ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </Overlay>
      )}

      <UserFormModal
        open={formMode !== null}
        mode={formMode ?? 'add'}
        initial={formUser}
        existingRoles={roles}
        onClose={() => setFormMode(null)}
        onSaved={(message) => {
          showToast(message)
          load(true)
        }}
      />

      {toast && (
        <div
          className={[
            'fixed right-6 bottom-6 z-[2000] rounded-[10px] px-[22px] py-3.5 text-sm font-semibold text-white shadow-lg',
            toast.tone === 'success' ? 'bg-success' : toast.tone === 'warn' ? 'bg-muted' : 'bg-error',
          ].join(' ')}
        >
          {toast.text}
        </div>
      )}
    </AppLayout>
  )
}

// ---------------------------------------------------------------- pieces

function Overlay({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/50 p-5"
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[460px]">
        {children}
      </div>
    </div>
  )
}

function Badge({
  children,
  tone,
  gold,
}: {
  children: React.ReactNode
  tone?: 'success' | 'error'
  gold?: boolean
}) {
  const base =
    'rounded-full px-3 py-[3px] text-[11px] font-bold tracking-[0.4px] uppercase'

  if (gold) return <span className={`${base} acc-badge-gold`}>{children}</span>

  const tones = {
    success: 'bg-success/12 text-success',
    error: 'bg-error/10 text-error',
    default: 'bg-brand-soft text-brand',
  }

  return <span className={`${base} ${tones[tone ?? 'default']}`}>{children}</span>
}

function InfoRow({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-2 text-[13px] break-all text-muted">
      <span className="shrink-0 text-brand">{icon}</span>
      {children}
    </div>
  )
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-[3px] border-b border-line py-[11px] last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <span className="shrink-0 text-xs font-semibold tracking-[0.5px] text-muted uppercase">
        {label}
      </span>
      <strong className="text-sm font-medium break-all text-ink sm:text-right">{children}</strong>
    </div>
  )
}
