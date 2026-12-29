import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { usePermissions } from '../auth/PermissionContext'

// Wraps any page that needs a signed-in user.
//
// Hiding a link in the sidebar is not access control: the address can still be
// typed. Pass the module a page belongs to and the page itself is closed to
// anyone without View on it.
export default function ProtectedRoute({
  children,
  module,
  adminOnly,
}: {
  children: ReactNode

  // The permission module this page belongs to. Left out, any signed-in
  // person may open it.
  module?: string

  // Pages the API guards by role rather than by permission, such as user
  // accounts and the audit trail.
  adminOnly?: boolean
}) {
  const { user, loading } = useAuth()
  const { loading: loadingPermissions, isAdmin, canView } = usePermissions()

  // Still reading storage - show nothing rather than flashing the login page.
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">
        Loading...
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  // Wait for the permissions before deciding. Without this, opening a page
  // directly would bounce to the dashboard every time, because nothing is
  // allowed until the list arrives.
  if (loadingPermissions) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">
        Loading...
      </div>
    )
  }

  if (adminOnly && !isAdmin) {
    return <Navigate to="/dashboard" replace />
  }

  if (module && !canView(module)) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}
