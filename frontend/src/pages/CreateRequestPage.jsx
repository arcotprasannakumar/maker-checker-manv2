import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../lib/api";
import { getStoredUser } from "../lib/authStorage";

function buildInitialFormState(preparedBy = "") {
  return {
    payable_to: "",
    date: "",
    details_purpose: "",
    amount_rs: "",
    expenses_account: "",
    amount_words: "",
    mode_of_payment: "",
    other_payment_mode: "",
    prepared_by: preparedBy,
    reviewed_by: "",
    approved_by: "",
    remarks: "",
    received_by: "",
  };
}

function extractApiErrorMessage(error) {
  const responseData = error?.response?.data;

  if (!responseData) {
    return error?.message || "Failed to create request.";
  }

  if (typeof responseData === "string") {
    return responseData;
  }

  if (responseData.detail) {
    return responseData.detail;
  }

  const firstEntry = Object.entries(responseData)[0];
  if (!firstEntry) {
    return "Failed to create request.";
  }

  const [fieldName, fieldErrors] = firstEntry;
  if (Array.isArray(fieldErrors) && fieldErrors.length > 0) {
    return `${fieldName}: ${fieldErrors[0]}`;
  }

  if (typeof fieldErrors === "string") {
    return `${fieldName}: ${fieldErrors}`;
  }

  return "Failed to create request.";
}

function CreateRequestPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = getStoredUser();
  const preparedBy = user?.username || "";
  const editRequestId = searchParams.get("edit");
  const isEditMode = Boolean(editRequestId);

  const [formData, setFormData] = useState(() =>
    buildInitialFormState(preparedBy)
  );
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isOtherPaymentMode = formData.mode_of_payment === "OTHERS";

  const inputClassName =
    "mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-sm outline-none transition duration-200 placeholder:text-slate-400 focus:border-slate-400 focus:ring-4 focus:ring-slate-200";
  const readOnlyClassName =
    "mt-2 w-full rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-500 shadow-sm";
  const labelClassName = "block text-sm font-semibold text-slate-700";
  const sectionClassName =
    "rounded-3xl border border-slate-200/80 bg-slate-50/70 p-5 sm:p-6";

  const requestNumberText = useMemo(() => "Auto-generated on submit", []);
  const isFormReady =
    Boolean(formData.payable_to.trim()) &&
    Boolean(formData.date) &&
    Boolean(formData.details_purpose.trim()) &&
    Boolean(formData.amount_rs.trim()) &&
    /^\d+(\.\d+)?$/.test(formData.amount_rs.trim()) &&
    Boolean(formData.expenses_account.trim()) &&
    Boolean(formData.amount_words.trim()) &&
    Boolean(formData.mode_of_payment) &&
    Boolean(formData.prepared_by.trim()) &&
    (!isOtherPaymentMode || Boolean(formData.other_payment_mode.trim()));

  useEffect(() => {
    const loadDraftRequest = async () => {
      if (!isEditMode) {
        setFormData(buildInitialFormState(preparedBy));
        return;
      }

      try {
        setPageLoading(true);
        setError("");
        setSuccess("");

        const response = await api.get(
          `/api/maker-checker/requests/${editRequestId}/`
        );
        const request = response.data;
        const payload = request.payload_data || {};

        if (request.current_status !== "DRAFT") {
          setError("Only draft requests can be edited.");
          return;
        }

        setFormData({
          payable_to: payload.payable_to || "",
          date: payload.date || "",
          details_purpose: payload.details_purpose || "",
          amount_rs: payload.amount_rs || "",
          expenses_account: payload.expenses_account || "",
          amount_words: payload.amount_words || "",
          mode_of_payment: payload.mode_of_payment || "",
          other_payment_mode: payload.other_payment_mode || "",
          prepared_by: payload.prepared_by || preparedBy,
          reviewed_by: payload.reviewed_by || "",
          approved_by: payload.approved_by || "",
          remarks: payload.remarks || "",
          received_by: payload.received_by || "",
        });
      } catch (loadError) {
        setError(loadError?.response?.data?.detail || "Failed to load draft request.");
      } finally {
        setPageLoading(false);
      }
    };

    loadDraftRequest();
  }, [editRequestId, isEditMode, preparedBy]);

  useEffect(() => {
    if (!isEditMode && preparedBy && !formData.prepared_by) {
      setFormData((prev) => ({
        ...prev,
        prepared_by: preparedBy,
      }));
    }
  }, [formData.prepared_by, isEditMode, preparedBy]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setSuccess("");

    if (name === "amount_rs") {
      const sanitizedAmount = value.replace(/[^\d.]/g, "");
      const normalizedAmount =
        sanitizedAmount.split(".").length > 2
          ? `${sanitizedAmount.split(".")[0]}.${sanitizedAmount
              .split(".")
              .slice(1)
              .join("")}`
          : sanitizedAmount;

      setFormData((prev) => ({
        ...prev,
        amount_rs: normalizedAmount,
      }));
      return;
    }

    setFormData((prev) => {
      if (name === "mode_of_payment" && value !== "OTHERS") {
        return {
          ...prev,
          mode_of_payment: value,
          other_payment_mode: "",
        };
      }

      return {
        ...prev,
        [name]: value,
      };
    });
  };

  const validateForm = () => {
    if (!formData.payable_to.trim()) {
      return "Payable To is required.";
    }

    if (!formData.date) {
      return "Date is required.";
    }

    if (!formData.details_purpose.trim()) {
      return "Details / Purpose is required.";
    }

    if (!formData.amount_rs.trim()) {
      return "Amount (Rs) is required.";
    }

    if (!/^\d+(\.\d+)?$/.test(formData.amount_rs.trim())) {
      return "Amount (Rs) must be a valid number.";
    }

    if (!formData.expenses_account.trim()) {
      return "Expenses Account is required.";
    }

    if (!formData.amount_words.trim()) {
      return "Amount in Words is required.";
    }

    if (!formData.mode_of_payment) {
      return "Mode of Payment is required.";
    }

    if (isOtherPaymentMode && !formData.other_payment_mode.trim()) {
      return "Other Payment Mode is required when mode of payment is OTHERS.";
    }

    if (!formData.prepared_by.trim()) {
      return "Prepared By is required.";
    }

    return "";
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    setError("");
    setSuccess("");

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);

    try {
      const payload = {
        title: "Expense Request",
        description: "Expense voucher request",
        request_type: "EXPENDITURE",
        payload_data: {
          payable_to: formData.payable_to,
          date: formData.date,
          details_purpose: formData.details_purpose,
          amount_rs: formData.amount_rs,
          expenses_account: formData.expenses_account,
          amount_words: formData.amount_words,
          mode_of_payment: formData.mode_of_payment,
          other_payment_mode: formData.other_payment_mode,
          prepared_by: formData.prepared_by,
          reviewed_by: "",
          approved_by: "",
          remarks: formData.remarks,
          received_by: formData.received_by,
        },
      };

      const response = isEditMode
        ? await api.patch(`/api/maker-checker/requests/${editRequestId}/`, payload)
        : await api.post("/api/maker-checker/requests/", payload);
      const generatedRequestNumber =
        response?.data?.request_number || "Generated by backend";

      setSuccess(
        isEditMode
          ? `Request updated successfully. Request No: ${generatedRequestNumber}`
          : `Request created successfully. Request No: ${generatedRequestNumber}`
      );

      if (isEditMode) {
        navigate("/maker-checker/my-requests");
        return;
      }

      setFormData(buildInitialFormState(preparedBy));
    } catch (submitError) {
      setError(extractApiErrorMessage(submitError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.96),_rgba(241,245,249,0.96)_42%,_rgba(226,232,240,0.92)_100%)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">
              Maker Checker
            </p>
            <div className="space-y-1">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                {isEditMode ? "Edit Expenditure Request" : "Expenditure Request Form"}
              </h1>
              <p className="max-w-2xl text-sm text-slate-600 sm:text-base">
                {isEditMode
                  ? "Update the saved draft details before submitting it from My Requests."
                  : "Fill in the expenditure details carefully. The request number will be assigned automatically after submission."}
              </p>
            </div>
          </div>

          <div className="flex w-full justify-start sm:w-auto sm:justify-end">
            <button
              type="button"
              onClick={() => navigate("/maker-dashboard")}
              className="inline-flex h-12 shrink-0 items-center justify-center rounded-2xl border border-slate-900 bg-slate-950 px-6 text-sm font-semibold text-white shadow-[0_16px_36px_rgba(15,23,42,0.22)] transition hover:-translate-y-0.5 hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-300"
              style={{ color: "#ffffff", backgroundColor: "#020617" }}
            >
              Back to Dashboard
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-[2rem] border border-white/70 bg-white/95 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
          <div className="border-b border-slate-200 bg-gradient-to-r from-slate-50 via-white to-slate-50 px-6 py-5 sm:px-8">
            <h2 className="text-xl font-semibold text-slate-900">
              Payment Information
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Submit the voucher details below for checker review.
            </p>
          </div>

          <div className="px-6 py-6 sm:px-8 sm:py-8">
            {pageLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                Loading request details...
              </div>
            ) : null}

            {error ? (
              <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                {error}
              </div>
            ) : null}

            {success ? (
              <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                {success}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-6">
              <section className={sectionClassName}>
                <div className="mb-4">
                  <h3 className="text-base font-semibold text-slate-900">
                    Request Info
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Basic request identification and transaction date.
                  </p>
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label className={labelClassName}>Request No</label>
                    <div className={readOnlyClassName}>{requestNumberText}</div>
                  </div>

                  <div>
                    <label htmlFor="date" className={labelClassName}>
                      Date <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="date"
                      name="date"
                      type="date"
                      value={formData.date}
                      onChange={handleChange}
                      className={inputClassName}
                    />
                  </div>
                </div>
              </section>

              <section className={sectionClassName}>
                <div className="mb-4">
                  <h3 className="text-base font-semibold text-slate-900">
                    Payment Details
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Enter payee, accounting head, amount, and payment mode.
                  </p>
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor="payable_to" className={labelClassName}>
                      Payable To <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="payable_to"
                      name="payable_to"
                      type="text"
                      value={formData.payable_to}
                      onChange={handleChange}
                      placeholder="Enter payee name"
                      className={inputClassName}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="expenses_account"
                      className={labelClassName}
                    >
                      Expenses Account <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="expenses_account"
                      name="expenses_account"
                      type="text"
                      value={formData.expenses_account}
                      onChange={handleChange}
                      placeholder="Enter account head"
                      className={inputClassName}
                    />
                  </div>
                </div>

                <div className="mt-5">
                  <label
                    htmlFor="details_purpose"
                    className={labelClassName}
                  >
                    Details / Purpose <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    id="details_purpose"
                    name="details_purpose"
                    value={formData.details_purpose}
                    onChange={handleChange}
                    rows={5}
                    placeholder="Describe the purpose of this expenditure"
                    className={`${inputClassName} resize-none`}
                  />
                </div>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor="amount_rs" className={labelClassName}>
                      Amount (Rs) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="amount_rs"
                      name="amount_rs"
                      type="text"
                      inputMode="decimal"
                      value={formData.amount_rs}
                      onChange={handleChange}
                      placeholder="Enter amount"
                      className={inputClassName}
                    />
                  </div>

                  <div>
                    <label htmlFor="amount_words" className={labelClassName}>
                      Amount in Words <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="amount_words"
                      name="amount_words"
                      type="text"
                      value={formData.amount_words}
                      onChange={handleChange}
                      placeholder="Enter amount in words"
                      className={inputClassName}
                    />
                  </div>
                </div>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  <div>
                    <label
                      htmlFor="mode_of_payment"
                      className={labelClassName}
                    >
                      Mode of Payment <span className="text-rose-500">*</span>
                    </label>
                    <select
                      id="mode_of_payment"
                      name="mode_of_payment"
                      value={formData.mode_of_payment}
                      onChange={handleChange}
                      className={inputClassName}
                    >
                      <option value="">Select payment mode</option>
                      <option value="CASH">CASH</option>
                      <option value="PhonePe / GPay">PhonePe / GPay</option>
                      <option value="OTHERS">OTHERS</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="other_payment_mode"
                      className={labelClassName}
                    >
                      Other Payment Mode
                    </label>
                    <input
                      id="other_payment_mode"
                      name="other_payment_mode"
                      type="text"
                      value={formData.other_payment_mode}
                      onChange={handleChange}
                      placeholder="Specify other payment mode"
                      disabled={!isOtherPaymentMode}
                      className={
                        isOtherPaymentMode ? inputClassName : readOnlyClassName
                      }
                    />
                  </div>
                </div>
              </section>

              <section className={sectionClassName}>
                <div className="mb-4">
                  <h3 className="text-base font-semibold text-slate-900">
                    Approval Details
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Prepared by is auto-filled. Reviewed and approved fields stay
                    read-only until checker action.
                  </p>
                </div>

                <div className="grid gap-5 md:grid-cols-3">
                  <div>
                    <label htmlFor="prepared_by" className={labelClassName}>
                      Prepared By <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="prepared_by"
                      name="prepared_by"
                      type="text"
                      value={formData.prepared_by}
                      onChange={handleChange}
                      className={inputClassName}
                    />
                  </div>

                  <div>
                    <label htmlFor="reviewed_by" className={labelClassName}>
                      Reviewed By
                    </label>
                    <input
                      id="reviewed_by"
                      name="reviewed_by"
                      type="text"
                      value={formData.reviewed_by}
                      readOnly
                      placeholder="Pending review"
                      className={readOnlyClassName}
                    />
                  </div>

                  <div>
                    <label htmlFor="approved_by" className={labelClassName}>
                      Approved By
                    </label>
                    <input
                      id="approved_by"
                      name="approved_by"
                      type="text"
                      value={formData.approved_by}
                      readOnly
                      placeholder="Pending approval"
                      className={readOnlyClassName}
                    />
                  </div>
                </div>
              </section>

              <section className={sectionClassName}>
                <div className="mb-4">
                  <h3 className="text-base font-semibold text-slate-900">
                    Remarks and Receiver
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Add any optional remarks and receiver details.
                  </p>
                </div>

                <div className="space-y-5">
                  <div>
                    <label htmlFor="remarks" className={labelClassName}>
                      Remarks
                    </label>
                    <textarea
                      id="remarks"
                      name="remarks"
                      value={formData.remarks}
                      onChange={handleChange}
                      rows={4}
                      placeholder="Add any remarks"
                      className={`${inputClassName} resize-none`}
                    />
                  </div>

                  <div>
                    <label htmlFor="received_by" className={labelClassName}>
                      Received By
                    </label>
                    <input
                      id="received_by"
                      name="received_by"
                      type="text"
                      value={formData.received_by}
                      onChange={handleChange}
                      placeholder="Enter receiver name"
                      className={inputClassName}
                    />
                  </div>
                </div>
              </section>

              <div className="sticky bottom-4 z-10 flex flex-col gap-4 rounded-3xl border border-slate-300 bg-white px-5 py-4 shadow-[0_16px_40px_rgba(15,23,42,0.10)] sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-500">
                  The generated request number will appear in the success message
                  after submission.
                </p>

                <div className="flex w-full justify-start sm:w-auto sm:justify-end">
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex h-12 min-w-[170px] items-center justify-center rounded-2xl border border-slate-900 bg-slate-950 px-6 text-sm font-semibold text-white shadow-[0_16px_36px_rgba(15,23,42,0.22)] transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                    style={{ color: "#ffffff", backgroundColor: "#020617" }}
                  >
                    {loading
                      ? isEditMode
                        ? "Saving..."
                        : "Creating..."
                      : success && !isEditMode
                      ? "Submitted"
                      : isEditMode
                      ? "Save Changes"
                      : isFormReady
                      ? "Submit Request"
                      : "Create Request"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CreateRequestPage;
