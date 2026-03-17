import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";

function AdminPendingUsersPage() {
  const navigate = useNavigate();
  const [pendingUsers, setPendingUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchPendingUsers = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await api.get("/api/users/pending-users/");
      setPendingUsers(response.data);
    } catch {
      setError("Failed to load pending users.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingUsers();
  }, []);

  const handleApprove = async (userRoleId) => {
    try {
      setMessage("");
      setError("");
      const response = await api.post(`/api/users/approve-user/${userRoleId}/`);
      setMessage(response.data.detail);
      fetchPendingUsers();
    } catch (err) {
      setError(err.response?.data?.detail || "Approve failed.");
    }
  };

  const handleReject = async (userRoleId) => {
    try {
      setMessage("");
      setError("");
      const response = await api.post(`/api/users/reject-user/${userRoleId}/`);
      setMessage(response.data.detail);
      fetchPendingUsers();
    } catch (err) {
      setError(err.response?.data?.detail || "Reject failed.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Pending User Approvals
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Review and approve checker or admin registrations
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

      <main className="mx-auto max-w-7xl px-6 py-10">
        {message && (
          <div className="mb-4 rounded-lg bg-green-100 px-4 py-3 text-sm text-green-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg bg-red-100 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <div className="border-b px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-800">
              Pending Users
            </h2>
          </div>

          {loading ? (
            <div className="px-6 py-6 text-slate-500">Loading...</div>
          ) : pendingUsers.length === 0 ? (
            <div className="px-6 py-6 text-slate-500">
              No pending users found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Username
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Email
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Role
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pendingUsers.map((item) => (
                    <tr key={item.user_role_id} className="border-t">
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {item.username}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {item.email || "-"}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {item.role}
                      </td>
                      <td className="px-6 py-4 text-sm text-amber-600">
                        {item.status}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleApprove(item.user_role_id)}
                            className="rounded-lg bg-green-600 px-3 py-2 text-white hover:bg-green-700"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleReject(item.user_role_id)}
                            className="rounded-lg bg-red-600 px-3 py-2 text-white hover:bg-red-700"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default AdminPendingUsersPage;
