import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import ClientsPage from './pages/ClientsPage'
import EmployeesPage from './pages/EmployeesPage'
import UsersPage from './pages/UsersPage'
import ControlUnitPage from './pages/ControlUnitPage'
import ManageAccessPage from './pages/ManageAccessPage'
import ApprovalsPage from './pages/ApprovalsPage'
import AuditTrailPage from './pages/AuditTrailPage'
import ProjectsPage from './pages/ProjectsPage'
import ProjectDetailPage from './pages/ProjectDetailPage'
import MaterialsPage from './pages/MaterialsPage'
import MaterialHistoryPage from './pages/MaterialHistoryPage'
import MaterialRequestsPage from './pages/MaterialRequestsPage'
import SuppliersPage from './pages/SuppliersPage'
import AssignmentsPage from './pages/AssignmentsPage'

// Every page of the app is listed here.
// Pages inside ProtectedRoute need a signed-in user.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/users"
        element={
          <ProtectedRoute>
            <UsersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/control-unit"
        element={
          <ProtectedRoute>
            <ControlUnitPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/control-unit/:userId"
        element={
          <ProtectedRoute>
            <ManageAccessPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/clients"
        element={
          <ProtectedRoute>
            <ClientsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/employees"
        element={
          <ProtectedRoute>
            <EmployeesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/approvals"
        element={
          <ProtectedRoute>
            <ApprovalsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/audit"
        element={
          <ProtectedRoute>
            <AuditTrailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/projects"
        element={
          <ProtectedRoute>
            <ProjectsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/projects/:id"
        element={
          <ProtectedRoute>
            <ProjectDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/materials"
        element={
          <ProtectedRoute>
            <MaterialsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/materials/:id/history"
        element={
          <ProtectedRoute>
            <MaterialHistoryPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/material-requests"
        element={
          <ProtectedRoute>
            <MaterialRequestsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/suppliers"
        element={
          <ProtectedRoute>
            <SuppliersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/assignments"
        element={
          <ProtectedRoute>
            <AssignmentsPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
