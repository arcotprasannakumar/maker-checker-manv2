import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  clearAuthSession,
  getStoredUser,
} from "../lib/authStorage";

function HomePage() {
  const navigate = useNavigate();
  const [loggedInUser, setLoggedInUser] = useState(() => getStoredUser());

  const handleLogout = () => {
    clearAuthSession();
    setLoggedInUser(null);
    navigate("/");
  };

  const handleMakerCheckerAccess = () => {
    const user = getStoredUser();

    if (!user) {
      navigate("/login");
      return;
    }
    const roles = user.roles || [];

    if (roles.includes("ADMIN")) {
      navigate("/admin-dashboard");
    } else if (
      roles.includes("CHECKER_1") ||
      roles.includes("CHECKER_2") ||
      roles.includes("CHECKER_3")
    ) {
      navigate("/checker-dashboard");
    } else if (roles.includes("MAKER")) {
      navigate("/maker-dashboard");
    } else {
      navigate("/login");
    }
  };

  const isAdmin = loggedInUser?.roles?.includes("ADMIN");

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Application Portal
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Select an application to continue
            </p>
          </div>

          <div className="flex items-center gap-3">
            {loggedInUser ? (
              <>
                <div className="text-right">
                  <p className="text-sm font-medium text-slate-800">
                    {loggedInUser.username}
                  </p>
                  <p className="text-xs text-slate-500">
                    {loggedInUser.roles?.join(", ")}
                  </p>
                </div>

                {isAdmin && (
                  <button
                    onClick={() => navigate("/admin/pending-users")}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Admin
                  </button>
                )}

                <button
                  onClick={handleLogout}
                  className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => navigate("/login")}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Login
                </button>

                <button
                  onClick={() => navigate("/register")}
                  className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
                >
                  Register
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <button
            onClick={handleMakerCheckerAccess}
            className="rounded-2xl bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
          >
            <h2 className="text-xl font-semibold text-slate-800">
              Maker Checker
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Create requests and manage approvals from checkers.
            </p>
          </button>
        </div>
      </main>
    </div>
  );
}

export default HomePage;
