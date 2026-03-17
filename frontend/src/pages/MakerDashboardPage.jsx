import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import { getStoredUser } from "../lib/authStorage";

function MakerDashboardPage() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const user = getStoredUser();

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        if (!user?.id) {
          setRequests([]);
          return;
        }

        const response = await api.get("/api/maker-checker/requests/");
        setRequests(response.data);
      } catch (error) {
        console.error("Failed to fetch requests", error);
      } finally {
        setLoading(false);
      }
    };

    fetchRequests();
  }, [user?.id]);

  const draftCount = requests.filter(
    (item) => item.current_status === "DRAFT"
  ).length;

  const inReviewCount = requests.filter(
    (item) => item.current_status === "IN_REVIEW"
  ).length;

  const approvedCount = requests.filter(
    (item) => item.current_status === "APPROVED"
  ).length;

  const rejectedCount = requests.filter(
    (item) => item.current_status === "REJECTED"
  ).length;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Maker Dashboard</h1>
            <p className="mt-1 text-sm text-slate-500">
              Create and track your requests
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
        <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Draft</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-800">
              {loading ? "..." : draftCount}
            </h2>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">In Review</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-800">
              {loading ? "..." : inReviewCount}
            </h2>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Approved</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-800">
              {loading ? "..." : approvedCount}
            </h2>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Rejected</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-800">
              {loading ? "..." : rejectedCount}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <button
            onClick={() => navigate("/maker-checker/create-request")}
            className="rounded-2xl bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
          >
            <h2 className="text-xl font-semibold text-slate-800">Create Request</h2>
            <p className="mt-2 text-slate-500">
              Create a new maker request for approval.
            </p>
          </button>

          <button
            onClick={() => navigate("/maker-checker/my-requests")}
            className="rounded-2xl bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
          >
            <h2 className="text-xl font-semibold text-slate-800">My Requests</h2>
            <p className="mt-2 text-slate-500">
              View all requests and track their status.
            </p>
          </button>
        </div>
      </main>
    </div>
  );
}

export default MakerDashboardPage;
