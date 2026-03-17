import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import { getStoredUser } from "../lib/authStorage";

function CheckerDashboardPage() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchApprovals = async () => {
      try {
        const response = await api.get("/api/approvals/pending/");
        setApprovals(response.data);
      } catch (error) {
        console.error("Failed to fetch approvals", error);
      } finally {
        setLoading(false);
      }
    };

    if (user?.id) {
      fetchApprovals();
    }
  }, [user?.id]);

  const pendingCount = approvals.filter(
    (item) => item.decision_status === "PENDING"
  ).length;

  const approvedCount = approvals.filter(
    (item) => item.decision_status === "APPROVED"
  ).length;

  const rejectedCount = approvals.filter(
    (item) => item.decision_status === "REJECTED"
  ).length;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Checker Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Review assigned approvals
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

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-10">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Pending</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-800">
              {loading ? "..." : pendingCount}
            </h2>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Approved by Me</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-800">
              {loading ? "..." : approvedCount}
            </h2>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Rejected by Me</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-800">
              {loading ? "..." : rejectedCount}
            </h2>
          </div>
        </div>

        <button
          onClick={() => navigate("/maker-checker/checker-approvals")}
          className="rounded-2xl bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
        >
          <h2 className="text-xl font-semibold text-slate-800">
            Pending Approvals
          </h2>
          <p className="mt-2 text-slate-500">
            View and process your assigned approvals.
          </p>
        </button>
      </main>
    </div>
  );
}

export default CheckerDashboardPage;
