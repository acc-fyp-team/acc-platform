import { useEffect, useMemo, useState } from 'react'
import {
  AtSign,
  Copy,
  KeyRound,
  Mail,
  Pencil,
  Plus,
  Search,
  Trash2,
  Unlock,
  UserCheck,
  Users as UsersIcon,
  UserX,
} from 'lucide-react'
import AppLayout from '../components/AppLayout'
import UserFormModal, { type UserRecord } from '../components/UserFormModal'
import {
  Badge,
  CloseButton,
  ConfirmDelete,
  DetailRow,
  EmptyState,
  InfoRow,
  Overlay,
  StatCards,
  ToastBox,
  formatDateTime,
  initial,
  type StatCard,
  type Toast,
} from '../components/ListUI'
import { useAuth } from '../auth/AuthContext'
import Pagination, { usePagination } from '../components/Pagination'
import { SkeletonCards } from '../components/Skeleton'
import { api, errorMessage } from '../lib/api'

type StatusFilter = 'All' | 'Active' | 'Inactive'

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

  // Holds the new password only while the admin has it on screen. Nothing
  // keeps it afterwards, here or on the server.
  const [resetFor, setResetFor] = useState<{ user: UserRecord; password: string } | null>(null)

  // The server sends the moment a lockout ends; whether it is still on
  // depends on the time right now.
  const isLocked = (u: UserRecord) =>
    u.lockedUntil !== null && new Date(u.lockedUntil) > new Date()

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

  // A filter change goes back to page one; a plain reload stays put.
  const paging = usePagination(filtered, {
    resetKey: `${search}|${roleFilter}|${statusFilter}`,
    getId: (u) => u.userID,
  })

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

  async function handleResetPassword(u: UserRecord) {
    if (busy) return
    setBusy(true)
    try {
      const res = await api.post<{ temporaryPassword: string }>(
        `/api/users/${u.userID}/reset-password`,
      )
      // Shown once, on this screen. There is no way to fetch it again.
      setResetFor({ user: u, password: res.data.temporaryPassword })
      setDetailUser(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not reset the password.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleUnlock(u: UserRecord) {
    if (busy) return
    setBusy(true)
    try {
      await api.post(`/api/users/${u.userID}/unlock`)
      showToast(`${u.fullName} can sign in again.`)
      setDetailUser(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not unlock the account.'), 'error')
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

  const statCards: StatCard<StatusFilter>[] = [
    { key: 'All', label: 'Total Users', value: stats.total, Icon: UsersIcon, tone: 'brand' },
    { key: 'Active', label: 'Active', value: stats.active, Icon: UserCheck, tone: 'success' },
    { key: 'Inactive', label: 'Inactive', value: stats.inactive, Icon: UserX, tone: 'error' },
  ]

  return (
    <AppLayout title="User Management">
      <StatCards
        cards={statCards}
        active={statusFilter}
        onPick={setStatusFilter}
        loading={loading}
      />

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
        <SkeletonCards />
      ) : filtered.length === 0 ? (
        <EmptyState
          Icon={UsersIcon}
          title={users.length === 0 ? 'No users yet' : 'No users match your filters'}
          text={
            users.length === 0
              ? 'Add your first user to get started.'
              : 'Try adjusting your search or filters.'
          }
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-5">
          {paging.pageItems.map((u) => (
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
                  initial(u.fullName)
                )}
              </div>

              <h4 className="mb-2.5 font-heading text-[17px] font-bold text-ink">{u.fullName}</h4>

              <div className="mb-4 flex flex-wrap justify-center gap-1.5">
                <Badge gold={isSelf(u)}>{u.role}</Badge>
                {!u.isActive && <Badge tone="error">Inactive</Badge>}
                {isLocked(u) && <Badge tone="warn">Locked</Badge>}
              </div>

              <div className="flex flex-col gap-2 border-t border-line pt-3.5">
                <InfoRow icon={<Mail size={14} />}>{u.email}</InfoRow>
                <InfoRow icon={<AtSign size={14} />}>@{u.username}</InfoRow>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filtered.length > 0 && <Pagination {...paging} label="users" />}

      {/* Detail */}
      {detailUser && (
        <Overlay onClose={() => setDetailUser(null)}>
          <div className="relative w-full max-w-[460px] rounded-card bg-card px-7 pt-8 pb-7">
            <CloseButton onClick={() => setDetailUser(null)} />

            <div className="mb-[22px] text-center">
              <div className="mx-auto mb-3.5 flex h-[84px] w-[84px] items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-brand to-brand-dark text-[32px] font-bold text-white">
                {detailUser.profilePicture ? (
                  <img src={detailUser.profilePicture} alt="" className="h-full w-full object-cover" />
                ) : (
                  initial(detailUser.fullName)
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
                {isLocked(detailUser) && <Badge tone="warn">Locked</Badge>}
              </div>
            </div>

            <div className="mb-[22px] rounded-[10px] bg-page px-[18px] py-2">
              <DetailRow label="Username">@{detailUser.username}</DetailRow>
              <DetailRow label="Email">{detailUser.email}</DetailRow>
              {detailUser.phone && <DetailRow label="Phone">{detailUser.phone}</DetailRow>}
              {detailUser.secondaryPhone && (
                <DetailRow label="Secondary">{detailUser.secondaryPhone}</DetailRow>
              )}
              {isLocked(detailUser) && (
                <DetailRow label="Locked until">
                  {formatDateTime(detailUser.lockedUntil)}
                </DetailRow>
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

            {!isSelf(detailUser) && (
              <div className="mt-2.5 flex gap-2.5">
                <button
                  onClick={() => handleResetPassword(detailUser)}
                  disabled={busy}
                  className="flex flex-1 items-center justify-center gap-[7px] rounded-[10px] border border-line bg-card px-2 py-[11px] text-sm font-semibold text-ink transition hover:border-brand hover:text-brand disabled:opacity-60"
                >
                  <KeyRound size={16} />
                  Reset password
                </button>
                {isLocked(detailUser) && (
                  <button
                    onClick={() => handleUnlock(detailUser)}
                    disabled={busy}
                    className="flex flex-1 items-center justify-center gap-[7px] rounded-[10px] border border-warning/40 bg-card px-2 py-[11px] text-sm font-semibold text-warning transition hover:bg-warning/10 disabled:opacity-60"
                  >
                    <Unlock size={16} />
                    Unlock
                  </button>
                )}
              </div>
            )}
          </div>
        </Overlay>
      )}

      {/* The new password, shown once */}
      {resetFor && (
        <Overlay onClose={() => setResetFor(null)}>
          <div className="w-full max-w-[420px] rounded-card bg-card px-7 py-8 text-center">
            <span className="mx-auto mb-[18px] flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-brand">
              <KeyRound size={28} />
            </span>
            <h3 className="mb-2.5 font-heading text-[19px] font-bold text-ink">
              New password for {resetFor.user.fullName}
            </h3>
            <p className="mb-5 text-sm leading-relaxed text-muted">
              Copy it now and give it to them. It is stored only as a hash, so it
              cannot be shown again - a lost password means another reset.
            </p>

            <div className="mb-5 rounded-[10px] border border-line-strong bg-page px-4 py-3 font-mono text-[17px] tracking-wide break-all text-ink select-all">
              {resetFor.password}
            </div>

            <div className="flex gap-3">
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(resetFor.password)
                    showToast('Password copied.')
                  } catch {
                    showToast('Could not copy. Select it and copy by hand.', 'warn')
                  }
                }}
                className="flex flex-1 items-center justify-center gap-[7px] rounded-[10px] bg-brand py-3 text-[14.5px] font-semibold text-white transition hover:bg-brand-dark"
              >
                <Copy size={16} />
                Copy
              </button>
              <button
                onClick={() => setResetFor(null)}
                className="flex-1 rounded-[10px] bg-page py-3 text-[14.5px] font-semibold text-muted transition hover:bg-hover"
              >
                Done
              </button>
            </div>
          </div>
        </Overlay>
      )}

      {confirmDelete && (
        <ConfirmDelete
          question="Delete this user?"
          name={confirmDelete.fullName}
          note="will be permanently deleted, along with their permissions. This cannot be undone."
          busy={busy}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => handleDelete(confirmDelete)}
        />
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

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}

