import { useCallback, useEffect, useState, type FormEvent } from "react";
import api, { USER_KEY, getErrorMessage } from "../api/axios";

type Client = {
  _id: string;
  name: string;
};

type Project = {
  _id: string;
  name: string;
  status: string;
  clientId: Client | string | null;
};

const PAGE_SIZE = 10;

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  COMPLETED: "Completed",
  ON_HOLD: "On Hold"
};

// UI only: the backend enforces the real role check
function readCanEdit(): boolean {
  try {
    const user = JSON.parse(localStorage.getItem(USER_KEY) ?? "null");
    return user?.role !== "VIEWER";
  } catch {
    return true;
  }
}

function clientName(clientId: Project["clientId"]): string {
  if (clientId && typeof clientId === "object") {
    return clientId.name;
  }

  return "-";
}

export default function Projects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [name, setName] = useState("");
  const [clientId, setClientId] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [canEdit] = useState(readCanEdit);

  const loadProjects = useCallback(async (targetPage: number) => {
    setLoading(true);

    try {
      const { data } = await api.get("/projects", {
        params: { page: targetPage, limit: PAGE_SIZE }
      });

      // The last project on a page was deleted: step back one page
      if (data.projects.length === 0 && targetPage > 1) {
        setPage(targetPage - 1);
        return;
      }

      setProjects(data.projects);
      setTotalPages(Math.max(1, data.pagination.totalPages));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load projects"));
    } finally {
      setLoading(false);
    }
  }, []);

  // Clients for the dropdown (the API allows at most 100 per request)
  useEffect(() => {
    api
      .get("/clients", { params: { page: 1, limit: 100 } })
      .then(({ data }) => setClients(data.clients))
      .catch(err => setError(getErrorMessage(err, "Failed to load clients")));
  }, []);

  useEffect(() => {
    loadProjects(page);
  }, [page, loadProjects]);

  async function addProject(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      await api.post("/projects", { clientId, name, status });

      setName("");
      setClientId("");
      setStatus("ACTIVE");

      // Newest projects are listed first, so show page 1
      if (page === 1) {
        await loadProjects(1);
      } else {
        setPage(1);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to create project"));
    } finally {
      setSaving(false);
    }
  }

  async function deleteProject(id: string) {
    if (!window.confirm("Delete this project?")) {
      return;
    }

    setError("");

    try {
      await api.delete(`/projects/${id}`);
      await loadProjects(page);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete project"));
    }
  }

  const columnCount = canEdit ? 4 : 3;

  return (
    <div>
      <h1>Projects</h1>

      {canEdit && (
        <form onSubmit={addProject} className="form-row">
          <input
            placeholder="Project name"
            value={name}
            onChange={e => setName(e.target.value)}
            minLength={2}
            maxLength={100}
            required
          />

          <select value={clientId} onChange={e => setClientId(e.target.value)} required>
            <option value="">Select client</option>

            {clients.map(client => (
              <option key={client._id} value={client._id}>
                {client.name}
              </option>
            ))}
          </select>

          <select value={status} onChange={e => setStatus(e.target.value)}>
            <option value="ACTIVE">Active</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
          </select>

          <button type="submit" disabled={saving}>
            {saving ? "Adding..." : "Add Project"}
          </button>
        </form>
      )}

      {error && <p className="error">{error}</p>}

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Project</th>
              <th>Client</th>
              <th>Status</th>
              {canEdit && <th>Action</th>}
            </tr>
          </thead>

          <tbody>
            {loading && (
              <tr>
                <td colSpan={columnCount}>Loading...</td>
              </tr>
            )}

            {!loading && projects.length === 0 && (
              <tr>
                <td colSpan={columnCount}>No projects yet.</td>
              </tr>
            )}

            {!loading &&
              projects.map(project => (
                <tr key={project._id}>
                  <td>{project.name}</td>
                  <td>{clientName(project.clientId)}</td>
                  <td>{STATUS_LABELS[project.status] ?? project.status}</td>
                  {canEdit && (
                    <td>
                      <button onClick={() => deleteProject(project._id)}>Delete</button>
                    </td>
                  )}
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <button onClick={() => setPage(page - 1)} disabled={page <= 1 || loading}>
            Previous
          </button>

          <span>
            Page {page} of {totalPages}
          </span>

          <button
            onClick={() => setPage(page + 1)}
            disabled={page >= totalPages || loading}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}