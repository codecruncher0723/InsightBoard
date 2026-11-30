
import { useCallback, useEffect, useState, type FormEvent } from "react";
import api, { USER_KEY, getErrorMessage } from "../api/axios";

type Client = {
  _id: string;
  name: string;
  email?: string | null;
};

const PAGE_SIZE = 10;

// UI only: the backend enforces the real role check
function readCanEdit(): boolean {
  try {
    const user = JSON.parse(localStorage.getItem(USER_KEY) ?? "null");
    return user?.role !== "VIEWER";
  } catch {
    return true;
  }
}

export default function Clients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [canEdit] = useState(readCanEdit);

  const loadClients = useCallback(async (targetPage: number) => {
    setLoading(true);

    try {
      const { data } = await api.get("/clients", {
        params: { page: targetPage, limit: PAGE_SIZE }
      });

      // The last client on a page was deleted: step back one page
      if (data.clients.length === 0 && targetPage > 1) {
        setPage(targetPage - 1);
        return;
      }

      setClients(data.clients);
      setTotalPages(Math.max(1, data.pagination.totalPages));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load clients"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClients(page);
  }, [page, loadClients]);

  async function addClient(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      await api.post("/clients", { name, email });
      setName("");
      setEmail("");

      // Newest clients are listed first, so show page 1
      if (page === 1) {
        await loadClients(1);
      } else {
        setPage(1);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to add client"));
    } finally {
      setSaving(false);
    }
  }

  async function deleteClient(id: string) {
    if (!window.confirm("Delete this client?")) {
      return;
    }

    setError("");

    try {
      await api.delete(`/clients/${id}`);
      await loadClients(page);
    } catch (err) {
      // For example 409: the client still has projects or invoices
      setError(getErrorMessage(err, "Failed to delete client"));
    }
  }

  return (
    <div>
      <h1>Clients</h1>

      {canEdit && (
        <form onSubmit={addClient} className="form-row">
          <input
            placeholder="Client name"
            value={name}
            onChange={e => setName(e.target.value)}
            minLength={2}
            maxLength={100}
            required
          />

          <input
            type="email"
            placeholder="Client email (optional)"
            value={email}
            onChange={e => setEmail(e.target.value)}
          />

          <button type="submit" disabled={saving}>
            {saving ? "Adding..." : "Add Client"}
          </button>
        </form>
      )}

      {error && <p className="error">{error}</p>}

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              {canEdit && <th>Action</th>}
            </tr>
          </thead>

          <tbody>
            {loading && (
              <tr>
                <td colSpan={canEdit ? 3 : 2}>Loading...</td>
              </tr>
            )}

            {!loading && clients.length === 0 && (
              <tr>
                <td colSpan={canEdit ? 3 : 2}>No clients yet.</td>
              </tr>
            )}

            {!loading &&
              clients.map(client => (
                <tr key={client._id}>
                  <td>{client.name}</td>
                  <td>{client.email || "-"}</td>
                  {canEdit && (
                    <td>
                      <button onClick={() => deleteClient(client._id)}>
                        Delete
                      </button>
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