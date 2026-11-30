import { useCallback, useEffect, useState } from "react";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip
} from "chart.js";
import api, { getErrorMessage } from "../api/axios";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

export type MonthlyRevenue = {
  year: number;
  month: number; // 1 to 12
  revenue: number; // paise
  invoiceCount: number;
};

type LatePayingClient = {
  clientId: string;
  clientName: string;
  email?: string | null;
  lateCount: number;
  lateAmount: number; // paise
  avgDaysLate: number;
};

type DashboardData = {
  summary: {
    totalRevenue: number;
    paidInvoiceCount: number;
    totalOutstanding: number;
    outstandingInvoiceCount: number;
    overdueAmount: number;
    overdueCount: number;
  };
  monthlyRevenue: MonthlyRevenue[];
  latePayingClients: LatePayingClient[];
};

type Client = {
  _id: string;
  name: string;
};

function monthLabel(year: number, month: number): string {
  return new Date(Date.UTC(year, month, 1)).toLocaleString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  });
}

function fillMonths(data: MonthlyRevenue[]) {
  if (!data || data.length === 0) {
    return [];
  }

  const byKey = new Map(data.map(item => [item.year * 12 + (item.month - 1), item.revenue]));
  const keys = [...byKey.keys()];
  const first = Math.min(...keys);
  const last = Math.max(...keys);

  const result: { label: string; rupees: number }[] = [];

  for (let key = first; key <= last; key++) {
    result.push({
      label: monthLabel(Math.floor(key / 12), key % 12),
      rupees: (byKey.get(key) ?? 0) / 100
    });
  }

  return result;
}

export function RevenueChart({ data }: { data: MonthlyRevenue[] }) {
  const months = fillMonths(data);

  if (months.length === 0) {
    return <p>No revenue in this period.</p>;
  }

  return (
    <div className="chart-box">
      <Bar
        data={{
          labels: months.map(m => m.label),
          datasets: [
            {
              label: "Revenue",
              data: months.map(m => m.rupees),
              backgroundColor: "#4f46e5",
              borderRadius: 6,
              maxBarThickness: 64
            }
          ]
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            tooltip: {
              callbacks: {
                label: context => `₹${Number(context.parsed.y).toLocaleString("en-IN")}`
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: { callback: value => `₹${Number(value).toLocaleString("en-IN")}` }
            }
          }
        }}
      />
    </div>
  );
}

function formatCurrency(paise: number): string {
  return `₹${((paise ?? 0) / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [clientId, setClientId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadClients() {
      try {
        const { data: res } = await api.get("/clients", { params: { limit: 100 } });
        setClients(res.clients ?? []);
      } catch {
        // Fallback gracefully if client list cannot be loaded
      }
    }

    loadClients();
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params: Record<string, string> = {};
      if (from) params.from = from;
      if (to) params.to = to;
      if (clientId) params.clientId = clientId;

      const { data: res } = await api.get("/dashboard/overview", { params });
      setData(res);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load dashboard"));
    } finally {
      setLoading(false);
    }
  }, [from, to, clientId]);

  useEffect(() => {
    loadDashboard();
  }, [from, to, clientId, loadDashboard]);

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Dashboard</h1>
        <p>Overview of your revenue and invoices</p>
      </div>

      <div className="filters">
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={e => setFrom(e.target.value)}
          />
        </label>

        <label>
          To
          <input
            type="date"
            value={to}
            onChange={e => setTo(e.target.value)}
          />
        </label>

        <label>
          Client
          <select
            value={clientId}
            onChange={e => setClientId(e.target.value)}
          >
            <option value="">All Clients</option>
            {clients.map(c => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        {(from || to || clientId) && (
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              setFrom("");
              setTo("");
              setClientId("");
            }}
          >
            Reset Filters
          </button>
        )}
      </div>

      {error && <p className="error-message">{error}</p>}

      {loading ? (
        <p>Loading dashboard...</p>
      ) : data ? (
        <>
          <div className="stats-grid">
            <div className="stat-card revenue-card">
              <span>Total Revenue</span>
              <h2>{formatCurrency(data.summary.totalRevenue)}</h2>
              <p>{data.summary.paidInvoiceCount} paid invoices</p>
            </div>

            <div className="stat-card outstanding-card">
              <span>Outstanding</span>
              <h2>{formatCurrency(data.summary.totalOutstanding)}</h2>
              <p>{data.summary.outstandingInvoiceCount} unpaid invoices</p>
            </div>

            <div className="stat-card overdue-card">
              <span>Overdue</span>
              <h2>{formatCurrency(data.summary.overdueAmount)}</h2>
              <p>{data.summary.overdueCount} overdue invoices</p>
            </div>
          </div>

          <div className="dashboard-section">
            <h2>Revenue Over Time</h2>
            <RevenueChart data={data.monthlyRevenue} />
          </div>

          <div className="dashboard-section">
            <h2>Late Paying Clients</h2>
            {data.latePayingClients.length === 0 ? (
              <p>No late paying clients found.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Email</th>
                    <th>Late Invoices</th>
                    <th>Total Late Amount</th>
                    <th>Avg Days Late</th>
                  </tr>
                </thead>
                <tbody>
                  {data.latePayingClients.map(c => (
                    <tr key={c.clientId}>
                      <td>{c.clientName}</td>
                      <td>{c.email || "-"}</td>
                      <td>{c.lateCount}</td>
                      <td>{formatCurrency(c.lateAmount)}</td>
                      <td>{c.avgDaysLate} days</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
