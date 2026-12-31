import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  Building2,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  DollarSign,
  HardHat,
  Inbox,
  LayoutGrid,
  LogOut,
  Package,
  ScrollText,
  Settings,
  ShieldCheck,
  Truck,
  type LucideIcon,
  User,
  UserPlus,
  Users,
} from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { usePermissions } from '../auth/PermissionContext'
import GlobalSearch from './GlobalSearch'

type NavItem = {
  label: string
  icon: LucideIcon
  to?: string // set once the screen exists

  // The permission module this screen belongs to. An item with one is shown
  // only to someone who may view that module.
  module?: string

  // Screens the API guards by role rather than by permission.
  adminOnly?: boolean
}

// The sidebar mirrors the ACC admin portal. Items without a `to`
// are planned screens that have not been built yet, so they are
// shown but dimmed instead of leading to an empty page.
//
// An item is listed only if the person may actually open it. A link to a
// screen that answers 403 is worse than no link at all.
const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Main',
    items: [{ label: 'Dashboard', icon: LayoutGrid, to: '/dashboard' }],
  },
  {
    title: 'Management',
    items: [
      { label: 'Users', icon: Users, to: '/users', adminOnly: true },
      { label: 'Control Unit', icon: ShieldCheck, to: '/control-unit', adminOnly: true },
      { label: 'Audit Trail', icon: ScrollText, to: '/audit', adminOnly: true },
      { label: 'Clients', icon: UserPlus, to: '/clients', module: 'Clients' },
      { label: 'Employees', icon: User, to: '/employees', module: 'Employees' },
      { label: 'Materials', icon: Package, to: '/materials', module: 'Materials' },
      { label: 'Material Requests', icon: Inbox, to: '/material-requests', module: 'MaterialRequests' },
      { label: 'Suppliers', icon: Truck, to: '/suppliers', module: 'Suppliers' },
      { label: 'Purchase Orders', icon: ClipboardList, to: '/purchase-orders', module: 'PurchaseOrders' },
      { label: 'Assignments', icon: CalendarDays, to: '/assignments', module: 'Assignments' },
      { label: 'Projects', icon: Building2, to: '/projects', module: 'Projects' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Attendance', icon: ClipboardList, to: '/attendance', module: 'Attendance' },
      { label: 'Salaries', icon: CreditCard, module: 'Salaries' },
      { label: 'Billing & Invoices', icon: DollarSign, module: 'Billing' },
      { label: 'Field View', icon: HardHat, to: '/field', module: 'Field' },
      { label: 'Notifications', icon: Bell },
      { label: 'Alerts', icon: AlertTriangle },
      { label: 'Approvals', icon: ClipboardCheck, to: '/approvals', module: 'Approvals' },
    ],
  },
  {
    title: 'Account',
    items: [{ label: 'Settings', icon: Settings }],
  },
]

export default function AppLayout({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  const { user, logout } = useAuth()
  const { isAdmin, canView } = usePermissions()
  const navigate = useNavigate()

  // Drop what this person cannot open, then drop any section left empty.
  const sections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => {
      if (item.adminOnly) return isAdmin
      if (item.module) return canView(item.module)
      return true
    }),
  })).filter((section) => section.items.length > 0)

  const initials = (user?.fullName ?? '')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-panel text-white lg:flex">
        <div className="flex items-center gap-3 px-6 py-6">
          <span className="font-heading text-2xl font-bold text-brand">ACC</span>
          <span className="h-8 w-px bg-white/15" />
          <span className="text-[11px] leading-tight font-medium tracking-wide text-white/60">
            ADMIN
            <br />
            PORTAL
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-6">
          {sections.map((section) => (
            <div key={section.title} className="mb-6">
              <p className="px-3 pb-2 text-[11px] font-semibold tracking-widest text-white/35 uppercase">
                {section.title}
              </p>

              {section.items.map((item) => {
                const Icon = item.icon

                // Not built yet - visible, but clearly inactive.
                if (!item.to) {
                  return (
                    <div
                      key={item.label}
                      className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/25"
                      title="Coming in a later sprint"
                    >
                      <Icon size={18} />
                      {item.label}
                    </div>
                  )
                }

                return (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    className={({ isActive }) =>
                      [
                        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition',
                        isActive
                          ? 'bg-brand font-medium text-white'
                          : 'text-white/70 hover:bg-white/5 hover:text-white',
                      ].join(' ')
                    }
                  >
                    <Icon size={18} />
                    {item.label}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* Content */}
      <div className="flex min-w-0 flex-1 flex-col bg-page">
        <header className="flex items-center justify-between border-b border-line bg-card px-6 py-4">
          <h1 className="font-heading text-xl font-semibold text-ink">{title}</h1>

          <div className="flex items-center gap-4">
            <GlobalSearch />

            <div className="hidden text-right sm:block">
              <div className="text-sm font-medium text-ink">{user?.fullName}</div>
              <div className="text-xs text-muted">{user?.role}</div>
            </div>

            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
              {initials || 'U'}
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-muted transition hover:bg-hover hover:text-ink"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  )
}
