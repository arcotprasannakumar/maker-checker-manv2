import { Navigate } from "react-router-dom";
import { getAuthToken, getStoredUser } from "../lib/authStorage";

function ProtectedRoute({ children, allowedRoles = [] }) {
  const user = getStoredUser();
  const authToken = getAuthToken();

  if (!user || !authToken) {
    return <Navigate to="/login" replace />;
  }
  const userRoles = user.roles || [];

  const hasAccess =
    allowedRoles.length === 0 ||
    allowedRoles.some((role) => userRoles.includes(role));

  if (!hasAccess) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default ProtectedRoute;
