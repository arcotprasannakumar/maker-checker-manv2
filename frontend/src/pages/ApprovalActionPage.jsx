import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import api from "../lib/api";
import { getAuthToken, getStoredUser } from "../lib/authStorage";

const CHECKER_ROLES = ["CHECKER_1", "CHECKER_2", "CHECKER_3"];

function extractApiErrorMessage(error, fallbackMessage) {
  const responseData = error?.response?.data;

  if (!responseData) {
    return fallbackMessage;
  }

  if (typeof responseData === "string") {
    return responseData;
  }

  if (responseData.detail) {
    return responseData.detail;
  }

  return fallbackMessage;
}

function DetailRow({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-sm text-slate-800">{value || "N/A"}</p>
    </div>
  );
}

function ApprovalActionPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const approvalId = searchParams.get("approval_id");
  const action = searchParams.get("action");
  const user = getStoredUser();
  const authToken = getAuthToken();
  const isChecker = CHECKER_ROLES.some((role) => user?.roles?.includes(role));
  const isApproveAction = action === "approve";
  const isRejectAction = action === "reject";

  const [approval, setApproval] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const requestDetails = useMemo(() => {
    const payload = approval?.request_payload_data || {};
    return {
      requestNumber: approval?.request_number,
      requestType: approval?.request_type,
      payableTo: payload.payable_to,
      date: payload.date,
      amount: payload.amount_rs,
      purpose: payload.details_purpose || approval?.request_description,
      preparedBy: approval?.prepared_by,
      status: approval?.request_status,
      checkerRole: approval?.checker_role,
      decisionStatus: approval?.decision_status,
    };
  }, [approval]);

  useEffect(() => {
    const loadApproval = async () => {
      if (!approvalId || (!isApproveAction && !isRejectAction)) {
        setError("The approval link is invalid.");
        setLoading(false);
        return;
      }

      if (!authToken || !user) {
        setLoading(false);
        return;
      }

      if (!isChecker) {
        setError("Only approved checkers can process approval links.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");
        const response = await api.get(`/api/approvals/${approvalId}/`);
        setApproval(response.data);
      } catch (loadError) {
        setError(
          extractApiErrorMessage(loadError, "Failed to load approval details.")
        );
      } finally {
        setLoading(false);
      }
    };

    loadApproval();
  }, [approvalId, authToken, isApproveAction, isChecker, isRejectAction, user]);

  const handleLoginRedirect = () => {
    const nextPath = `${location.pathname}${location.search}`;
    navigate(`/login?next=${encodeURIComponent(nextPath)}`);
  };

  const handleSubmit = async () => {
    if (!approvalId) {
      setError("Approval details are missing.");
      return;
    }

    const trimmedReason = reason.trim();
    if (isRejectAction && !trimmedReason) {
      setError("Rejection reason is required.");
      return;
    }

    try {
      setSubmitting(true);
      setMessage("");
      setError("");

      const response = isApproveAction
        ? await api.post(`/api/approvals/approve/${approvalId}/`, {})
        : await api.post(`/api/approvals/reject/${approvalId}/`, {
            comments: trimmedReason,
          });

      setApproval((prev) =>
        prev
          ? {
              ...prev,
              decision_status: isApproveAction ? "APPROVED" : "REJECTED",
              comments: isRejectAction ? trimmedReason : prev.comments,
            }
          : prev
      );
      setMessage(response.data.detail);
    } catch (submitError) {
      setError(
        extractApiErrorMessage(
          submitError,
          isApproveAction ? "Approve failed." : "Reject failed."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!authToken || !user) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-xl rounded-3xl bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">Approval Link</h1>
          <p className="mt-3 text-sm text-slate-600">
            Sign in with the assigned checker account to review this request.
          </p>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={handleLoginRedirect}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Go to Login
            </button>
            <button
              type="button"
              onClick={() => navigate("/")}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to Portal
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-col gap-4 rounded-3xl bg-white px-6 py-6 shadow-sm sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
              Maker Checker
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              {isApproveAction ? "Approve Request" : "Reject Request"}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Review the request details below and confirm your decision.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/checker-dashboard")}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Checker Dashboard
          </button>
        </div>

        {message ? (
          <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {message}
          </div>
        ) : null}

        {error ? (
          <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="rounded-3xl bg-white p-6 shadow-sm">
          {loading ? (
            <div className="py-8 text-sm text-slate-500">Loading approval details...</div>
          ) : approval ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <DetailRow label="Request Number" value={requestDetails.requestNumber} />
                <DetailRow label="Request Type" value={requestDetails.requestType} />
                <DetailRow label="Payable To" value={requestDetails.payableTo} />
                <DetailRow label="Date" value={requestDetails.date} />
                <DetailRow label="Amount" value={requestDetails.amount} />
                <DetailRow label="Prepared By" value={requestDetails.preparedBy} />
                <DetailRow label="Request Status" value={requestDetails.status} />
                <DetailRow label="Assigned Stage" value={requestDetails.checkerRole} />
              </div>

              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Purpose / Details
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">
                  {requestDetails.purpose || "N/A"}
                </p>
              </div>

              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Current Approval Status
                </p>
                <p className="mt-2 text-sm text-slate-800">
                  {requestDetails.decisionStatus}
                </p>
              </div>

              {isRejectAction ? (
                <div className="mt-6">
                  <label
                    htmlFor="approval-reason"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    Rejection Reason <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    id="approval-reason"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    rows={5}
                    placeholder="Enter the reason for rejection"
                    className="mt-2 w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm text-slate-800 outline-none focus:border-slate-500 focus:ring-4 focus:ring-slate-200"
                  />
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={
                    submitting ||
                    requestDetails.decisionStatus !== "PENDING" ||
                    (isRejectAction && !reason.trim())
                  }
                  className={`rounded-xl px-5 py-3 text-sm font-semibold text-white ${
                    isApproveAction
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-rose-600 hover:bg-rose-700"
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  {submitting
                    ? "Submitting..."
                    : isApproveAction
                    ? "Confirm Approve"
                    : "Confirm Reject"}
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/checker-dashboard")}
                  className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <div className="py-8 text-sm text-slate-500">
              No approval details are available for this link.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ApprovalActionPage;
