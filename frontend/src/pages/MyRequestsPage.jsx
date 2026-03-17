import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";

function getRequestDetails(payloadData = {}) {
  return {
    payableTo: payloadData.payable_to || "-",
    date: payloadData.date || "-",
    amount: payloadData.amount_rs || "-",
    purpose: payloadData.details_purpose || "-",
    preparedBy: payloadData.prepared_by || "-",
  };
}

function MyRequestsPage() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submittingRequestId, setSubmittingRequestId] = useState(null);

  const fetchRequests = async ({ preserveFeedback = false } = {}) => {
    try {
      setLoading(true);
      if (!preserveFeedback) {
        setError("");
        setMessage("");
      }

      const response = await api.get("/api/maker-checker/requests/");

      setRequests(response.data);
    } catch {
      setError("Failed to load requests.");
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    fetchRequests();
  }, []);

  const handleSubmitRequest = async (requestId) => {
    if (submittingRequestId) {
      return;
    }

    try {
      setError("");
      setMessage("");
      setSubmittingRequestId(requestId);

      const response = await api.post(
        `/api/maker-checker/requests/${requestId}/submit/`
      );

      setMessage(response.data.detail);
      await fetchRequests({ preserveFeedback: true });
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to submit request.");
    } finally {
      setSubmittingRequestId(null);
    }
  };

  const handleEditRequest = (requestId) => {
    navigate(`/maker-checker/create-request?edit=${requestId}`);
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">My Requests</h1>
            <p className="mt-1 text-sm text-slate-500">
              View all maker requests and their statuses
            </p>
          </div>

          <button
            onClick={() => navigate("/maker-dashboard")}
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
              Request List
            </h2>
          </div>

          {loading ? (
            <div className="px-6 py-6 text-slate-500">Loading...</div>
          ) : requests.length === 0 ? (
            <div className="px-6 py-6 text-slate-500">
              No requests found.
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
                      Payable To
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Amount
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Purpose / Details
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Prepared By
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Created At
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => {
                    const details = getRequestDetails(request.payload_data);

                    return (
                    <tr key={request.id} className="border-t">
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {request.request_number}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {details.payableTo}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {details.date}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {details.amount}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        <div className="max-w-xs whitespace-pre-wrap">
                          {details.purpose}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {details.preparedBy}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                          {request.current_status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {new Date(request.created_at).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {request.current_status === "DRAFT" ? (
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() => handleEditRequest(request.id)}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-700 hover:bg-slate-50"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleSubmitRequest(request.id)}
                              disabled={submittingRequestId === request.id}
                              className="rounded-lg bg-blue-600 px-3 py-2 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {submittingRequestId === request.id
                                ? "Submitting..."
                                : "Submit"}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">Submitted</span>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default MyRequestsPage;
