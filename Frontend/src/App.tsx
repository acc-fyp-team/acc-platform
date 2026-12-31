import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import HomePage from './pages/HomePage'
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
import PurchaseOrdersPage from './pages/PurchaseOrdersPage'
import AssignmentsPage from './pages/AssignmentsPage'
import FieldViewPage from './pages/FieldViewPage'
import AttendancePage from './pages/AttendancePage'
import MarkAttendancePage from './pages/MarkAttendancePage'

// Every page of the app is listed here.
// Pages inside ProtectedRoute need a signed-in user.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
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
          <ProtectedRoute adminOnly>
            <UsersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/control-unit"
        element={
          <ProtectedRoute adminOnly>
            <ControlUnitPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/control-unit/:userId"
        element={
          <ProtectedRoute adminOnly>
            <ManageAccessPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/clients"
        element={
          <ProtectedRoute module="Clients">
            <ClientsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/employees"
        element={
          <ProtectedRoute module="Employees">
            <EmployeesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/approvals"
        element={
          <ProtectedRoute module="Approvals">
            <ApprovalsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/audit"
        element={
          <ProtectedRoute adminOnly>
            <AuditTrailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/projects"
        element={
          <ProtectedRoute module="Projects">
            <ProjectsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/projects/:id"
        element={
          <ProtectedRoute module="Projects">
            <ProjectDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/materials"
        element={
          <ProtectedRoute module="Materials">
            <MaterialsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/materials/:id/history"
        element={
          <ProtectedRoute module="Materials">
            <MaterialHistoryPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/material-requests"
        element={
          <ProtectedRoute module="MaterialRequests">
            <MaterialRequestsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/suppliers"
        element={
          <ProtectedRoute module="Suppliers">
            <SuppliersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/purchase-orders"
        element={
          <ProtectedRoute module="PurchaseOrders">
            <PurchaseOrdersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/assignments"
        element={
          <ProtectedRoute module="Assignments">
            <AssignmentsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/field"
        element={
          <ProtectedRoute module="Field">
            <FieldViewPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/attendance"
        element={
          <ProtectedRoute module="Attendance">
            <AttendancePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/attendance/:projectId"
        element={
          <ProtectedRoute module="Attendance">
            <MarkAttendancePage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
