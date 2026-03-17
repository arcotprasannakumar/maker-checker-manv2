import { BrowserRouter, Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage";
import RegisterPage from "./pages/RegisterPage";
import LoginPage from "./pages/LoginPage";
import ApprovalActionPage from "./pages/ApprovalActionPage";
import AdminPendingUsersPage from "./pages/AdminPendingUsersPage";
import CreateRequestPage from "./pages/CreateRequestPage";
import MyRequestsPage from "./pages/MyRequestsPage";
import CheckerApprovalsPage from "./pages/CheckerApprovalsPage";
import MakerDashboardPage from "./pages/MakerDashboardPage";
import CheckerDashboardPage from "./pages/CheckerDashboardPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/approval-action" element={<ApprovalActionPage />} />

        <Route
          path="/maker-dashboard"
          element={
            <ProtectedRoute allowedRoles={["MAKER"]}>
              <MakerDashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/checker-dashboard"
          element={
            <ProtectedRoute allowedRoles={["CHECKER_1", "CHECKER_2", "CHECKER_3"]}>
              <CheckerDashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin-dashboard"
          element={
            <ProtectedRoute allowedRoles={["ADMIN"]}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/pending-users"
          element={
            <ProtectedRoute allowedRoles={["ADMIN"]}>
              <AdminPendingUsersPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/maker-checker/create-request"
          element={
            <ProtectedRoute allowedRoles={["MAKER"]}>
              <CreateRequestPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/maker-checker/my-requests"
          element={
            <ProtectedRoute allowedRoles={["MAKER"]}>
              <MyRequestsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/maker-checker/checker-approvals"
          element={
            <ProtectedRoute allowedRoles={["CHECKER_1", "CHECKER_2", "CHECKER_3"]}>
              <CheckerApprovalsPage />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
