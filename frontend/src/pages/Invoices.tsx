import { useCallback, useEffect, useState, type FormEvent } from "react";
import api, { USER_KEY, getErrorMessage } from "../api/axios";

type Client = {
  _id: string;
  name: string;
};

type Invoice = {
  _id: string;
  amount: number; // paise
  status: string;
  dueDate: string;
  clientId: Client | string | null;
};

type ImportResult = {
  total: number;
  imported: number;
  failed: number;
  errors: { row: number; message: string }[];
};

const PAGE_SIZE = 10;
const MAX_FILE_SIZE = 2 * 1024 * 1024; // matches the backend limit
const MAX_ERRORS_SHOWN = 20;

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  SENT: "Sent",
  PAID: "Paid",
  OVERDUE: "Overdue"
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

function clientName(clientId: Invoice["clientId"]): string {
  return clientId && typeof clientId === "object" ? clientId.name : "-";
}

function formatAmount(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

// Due dates are stored as UTC midnight, so format them in UTC
function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("en-IN", { timeZone: "UTC" });
}

export default function Invoices() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [clientId, setClientId] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState("DRAFT");
  const [dueDate, setDueDate] = useState("");

  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [canEdit] = useState(readCanEdit);

  const loadInvoices = useCallback(async (targetPage: number) => {
    setLoading(true);

    try {
      const { data } = await api.get("/invoices", {
        params: { page: targetPage, limit: PAGE_SIZE }
      });

      // The last invoice on a page was deleted: step back one page
      if (data.invoices.length === 0 && targetPage > 1) {
        setPage(targetPage - 1);
        return;
      }

      setInvoices(data.invoices);
      setTotalPages(Math.max(1, data.pagination.totalPages));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load invoices"));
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
    loadInvoices(page);
  }, [page, loadInvoices]);

  async function addInvoice(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      await api.post("/invoices", {
        clientId,
        amount: Math.round(Number(amount) * 100), // rupees to paise
        status,
        dueDate
      });

      setClientId("");
      setAmount("");
      setStatus("DRAFT");
      setDueDate("");

      await loadInvoices(page);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to create invoice"));
    } finally {
      setSaving(false);
    }
  }

  async function deleteInvoice(id: string) {
    if (!window.confirm("Delete this invoice?")) {
      return;
    }

    setError("");

    try {
      await api.delete(`/invoices/${id}`);
      await loadInvoices(page);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete invoice"));
    }
  }

  async function uploadCsv(e: FormEvent) {
    e.preventDefault();
    setError("");
    setImportResult(null);

    if (!file) {
      setError("Select a CSV file");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("File too large (max 2 MB)");
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      // No Content-Type header: the browser adds the multipart boundary
      const { data } = await api.post<ImportResult>("/invoices/import", formData);

      setImportResult(data);
      setFile(null);
      setFileInputKey(key => key + 1); // clears the file input

      await loadInvoices(page);
    } catch (err) {
      setError(getErrorMessage(err, "CSV import failed"));
    } finally {
      setUploading(false);
    }
  }

  const columnCount = canEdit ? 5 : 4;

  return (
    <div>
      <h1>Invoices</h1>

      {canEdit && (
        <>
          <form onSubmit={addInvoice} className="form-row">
            <select value={clientId} onChange={e => setClientId(e.target.value)} required>
              <option value="">Select client</option>

              {clients.map(client => (
                <option key={client._id} value={client._id}>
                  {client.name}
                </option>
              ))}
            </select>

            <input
              type="number"
              placeholder="Amount in INR"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              min="0.01"
              step="0.01"
              required
            />

            <select value={status} onChange={e => setStatus(e.target.value)}>
              <option value="DRAFT">Draft</option>
              <option value="SENT">Sent</option>
              <option value="PAID">Paid</option>
              <option value="OVERDUE">Overdue</option>
            </select>

            <input
              type="date"
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
              required
            />

            <button type="submit" disabled={saving}>
              {saving ? "Creating..." : "Create Invoice"}
            </button>
          </form>

          <h2>CSV Import</h2>

          <p className="hint">
            Columns: <code>clientEmail, amount, status, dueDate, paidAt</code>. The client email
            must match an existing client. <strong>Amount is in paise</strong> (₹1,500 is{" "}
            <code>150000</code>). Dates use <code>YYYY-MM-DD</code>; <code>paidAt</code> is
            optional. Maximum 1,000 rows and 2 MB.
          </p>

          <form onSubmit={uploadCsv} className="form-row">
            <input
              key={fileInputKey}
              type="file"
              accept=".csv"
              onChange={e => setFile(e.target.files?.[0] || null)}
              required
            />

            <button type="submit" disabled={uploading}>
              {uploading ? "Uploading..." : "Upload CSV"}
            </button>
          </form>
        </>
      )}

      {importResult && (
        <div className="import-result">
          <p>
            {importResult.imported} imported, {importResult.failed} failed (of{" "}
            {importResult.total} rows)
          </p>

          {importResult.errors.length > 0 && (
            <ul>
              {importResult.errors.slice(0, MAX_ERRORS_SHOWN).map(item => (
                <li key={item.row}>
                  Row {item.row}: {item.message}
                </li>
              ))}
            </ul>
          )}

          {importResult.errors.length > MAX_ERRORS_SHOWN && (
            <p>...and {importResult.errors.length - MAX_ERRORS_SHOWN} more</p>
          )}
        </div>
      )}

      {error && <p className="error">{error}</p>}

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Client</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Due Date</th>
              {canEdit && <th>Action</th>}
            </tr>
          </thead>

          <tbody>
            {loading && (
              <tr>
                <td colSpan={columnCount}>Loading...</td>
              </tr>
            )}

            {!loading && invoices.length === 0 && (
              <tr>
                <td colSpan={columnCount}>No invoices yet.</td>
              </tr>
            )}

            {!loading &&
              invoices.map(invoice => (
                <tr key={invoice._id}>
                  <td>{clientName(invoice.clientId)}</td>
                  <td>{formatAmount(invoice.amount)}</td>
                  <td>{STATUS_LABELS[invoice.status] ?? invoice.status}</td>
                  <td>{formatDate(invoice.dueDate)}</td>
                  {canEdit && (
                    <td>
                      <button onClick={() => deleteInvoice(invoice._id)}>Delete</button>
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