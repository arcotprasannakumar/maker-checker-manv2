import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import { getStoredUser } from "../lib/authStorage";

function CheckerApprovalsPage() {
  const navigate = useNavigate();
  const user = getStoredUser();

  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [rejectingApprovalId, setRejectingApprovalId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [processingId, setProcessingId] = useState(null);

  const refreshApprovals = async () => {
    const response = await api.get("/api/approvals/pending/");
    setApprovals(response.data);
  };

  useEffect(() => {
    const fetchApprovals = async () => {
      try {
        setLoading(true);
        setError("");

        await refreshApprovals();
      } catch {
        setError("Failed to load checker approvals.");
      } finally {
        setLoading(false);
      }
    };

    if (user?.id) {
      fetchApprovals();
    } else {
      setLoading(false);
      setError("Logged-in checker not found.");
    }
  }, [user?.id]);

  const handleApprove = async (approvalId) => {
    try {
      setMessage("");
      setError("");
      setProcessingId(approvalId);

      const response = await api.post(
        `/api/approvals/approve/${approvalId}/`,
        { comments: "Approved from UI" }
      );

      setMessage(response.data.detail);
      await refreshApprovals();
    } catch (err) {
      setError(err.response?.data?.detail || "Approve failed.");
    } finally {
      setProcessingId(null);
    }
  };

  const openRejectBox = (approvalId) => {
    setMessage("");
    setError("");
    setRejectingApprovalId(approvalId);
    setRejectReason("");
  };

  const closeRejectBox = () => {
    setRejectingApprovalId(null);
    setRejectReason("");
  };

  const handleReject = async (approvalId) => {
    const trimmedReason = rejectReason.trim();

    if (!trimmedReason) {
      setError("Please enter a rejection reason before submitting.");
      return;
    }

    try {
      setMessage("");
      setError("");
      setProcessingId(approvalId);

      const response = await api.post(
        `/api/approvals/reject/${approvalId}/`,
        { comments: trimmedReason }
      );

      setMessage(response.data.detail);
      closeRejectBox();
      await refreshApprovals();
    } catch (err) {
      setError(err.response?.data?.detail || "Reject failed.");
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Checker Approvals
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Review and process assigned requests
            </p>
          </div>

          <button
            onClick={() => navigate("/checker-dashboard")}
            className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Back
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
              Assigned Approvals
            </h2>
          </div>

          {loading ? (
            <div className="px-6 py-6 text-slate-500">Loading...</div>
          ) : approvals.length === 0 ? (
            <div className="px-6 py-6 text-slate-500">
              No approvals found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Request No
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Title
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Request Status
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Decision
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {approvals.map((item) => (
                    <tr key={item.id} className="border-t">
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {item.request_number}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {item.request_title}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {item.request_type}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {item.request_status}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {item.decision_status}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {item.decision_status === "PENDING" ? (
                          <div className="space-y-3">
                            <div className="flex flex-wrap gap-2">
                              <button
                                onClick={() => handleApprove(item.id)}
                                disabled={processingId === item.id}
                                className="rounded-lg bg-green-600 px-3 py-2 text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {processingId === item.id
                                  ? "Processing..."
                                  : "Approve"}
                              </button>
                              <button
                                onClick={() => openRejectBox(item.id)}
                                disabled={processingId === item.id}
                                className="rounded-lg bg-red-600 px-3 py-2 text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Reject
                              </button>
                            </div>

                            {rejectingApprovalId === item.id ? (
                              <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                                <label
                                  htmlFor={`reject-reason-${item.id}`}
                                  className="block text-sm font-medium text-slate-700"
                                >
                                  Rejection Reason
                                </label>
                                <textarea
                                  id={`reject-reason-${item.id}`}
                                  value={rejectReason}
                                  onChange={(event) =>
                                    setRejectReason(event.target.value)
                                  }
                                  rows={3}
                                  placeholder="Write the reason for rejection"
                                  className="mt-2 w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-red-300 focus:ring-2 focus:ring-red-100"
                                />
                                <div className="mt-3 flex flex-wrap gap-2">
                                  <button
                                    onClick={() => handleReject(item.id)}
                                    disabled={processingId === item.id}
                                    className="rounded-lg bg-red-600 px-3 py-2 text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    {processingId === item.id
                                      ? "Submitting..."
                                      : "Submit Rejection"}
                                  </button>
                                  <button
                                    onClick={closeRejectBox}
                                    type="button"
                                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-700 hover:bg-slate-50"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-slate-400">Processed</span>
                        )}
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

export default CheckerApprovalsPage;
