import { Navigate, Outlet } from "react-router-dom";
import { TOKEN_KEY } from "../api/axios";

export default function ProtectedRoute() {
  const token = localStorage.getItem(TOKEN_KEY);

  return token ? <Outlet /> : <Navigate to="/login" replace />;
}