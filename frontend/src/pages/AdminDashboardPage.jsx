import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";

function AdminDashboardPage() {
  const navigate = useNavigate();
  const [pendingUsers, setPendingUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPendingUsers = async () => {
      try {
        const response = await api.get("/api/users/pending-users/");
        setPendingUsers(response.data);
      } catch (error) {
        console.error("Failed to fetch pending users", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPendingUsers();
  }, []);

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Admin Dashboard</h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage users and approvals
            </p>
          </div>

          <button
            onClick={() => navigate("/")}
            className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Back to Portal
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10 space-y-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-1">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Pending User Approvals</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-800">
              {loading ? "..." : pendingUsers.length}
            </h2>
          </div>
        </div>

        <button
          onClick={() => navigate("/admin/pending-users")}
          className="rounded-2xl bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
        >
          <h2 className="text-xl font-semibold text-slate-800">Pending User Approvals</h2>
          <p className="mt-2 text-slate-500">
            Approve or reject checker/admin registrations.
          </p>
        </button>
      </main>
    </div>
  );
}

export default AdminDashboardPage;
