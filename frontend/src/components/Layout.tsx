import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { TOKEN_KEY, USER_KEY } from "../api/axios";

export default function Layout() {
  const navigate = useNavigate();

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <h2>InsightBoard</h2>

        <nav>
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/clients">Clients</NavLink>
          <NavLink to="/projects">Projects</NavLink>
          <NavLink to="/invoices">Invoices</NavLink>
          <NavLink to="/billing">Billing</NavLink>
          <NavLink to="/ai-summary">AI Summary</NavLink>
        </nav>

        <button onClick={logout}>Logout</button>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}