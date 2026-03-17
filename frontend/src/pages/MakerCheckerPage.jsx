import { useNavigate } from "react-router-dom";

function MakerCheckerPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Maker Checker
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage requests and approvals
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
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <button
            onClick={() => navigate("/maker-checker/create-request")}
            className="rounded-2xl bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
          >
            <h2 className="text-xl font-semibold text-slate-800">
              Create Request
            </h2>
            <p className="mt-2 text-slate-500">
              Create a new maker request for approval.
            </p>
          </button>

          <button
            onClick={() => navigate("/maker-checker/my-requests")}
            className="rounded-2xl bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
          >
            <h2 className="text-xl font-semibold text-slate-800">
              My Requests
            </h2>
            <p className="mt-2 text-slate-500">
              View all created requests and track their status.
            </p>
          </button>

          <button
            onClick={() => navigate("/maker-checker/checker-approvals")}
            className="rounded-2xl bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
          >
            <h2 className="text-xl font-semibold text-slate-800">
              Checker Approvals
            </h2>
            <p className="mt-2 text-slate-500">
              Review requests assigned to a checker.
            </p>
          </button>
        </div>
      </main>
    </div>
  );
}

export default MakerCheckerPage;
