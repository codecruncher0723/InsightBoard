import { Types } from "mongoose";
import { Invoice } from "../../../models";
import { AppError } from "../../errors";

const IST_OFFSET_MS = 330 * 60 * 1000;
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

// IST calendar month as a UTC time range
function getMonthWindow(month: string) {
  if (!MONTH_PATTERN.test(month)) {
    throw new AppError(400, "Month must be in YYYY-MM format");
  }

  const [year, monthNumber] = month.split("-").map(Number);

  const start = new Date(Date.UTC(year, monthNumber - 1, 1) - IST_OFFSET_MS);
  const end = new Date(Date.UTC(year, monthNumber, 1) - IST_OFFSET_MS);

  if (end > new Date()) {
    throw new AppError(400, "Only completed months can be summarized");
  }

  return { start, end };
}

function getPreviousMonth(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 2, 1));

  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function toRupees(paise: number) {
  return Number((paise / 100).toFixed(2));
}

// Total amount (paise) and number of invoices matching a filter
async function totals(match: Record<string, unknown>) {
  const [row] = await Invoice.aggregate<{ totalPaise: number; count: number }>([
    { $match: match },
    { $group: { _id: null, totalPaise: { $sum: "$amount" }, count: { $sum: 1 } } }
  ]);

  return { totalPaise: row?.totalPaise ?? 0, count: row?.count ?? 0 };
}

export async function collectMonthlyMetrics(organizationId: string, month: string) {
  const { start, end } = getMonthWindow(month);
  const previousMonth = getPreviousMonth(month);
  const previousWindow = getMonthWindow(previousMonth);

  // Aggregations do not cast strings to ObjectIds
  const orgId = new Types.ObjectId(organizationId);
  const now = new Date();

  // Same "overdue" rule as the dashboard: due before today (UTC)
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);

  const unpaid = { organizationId: orgId, status: { $in: ["SENT", "OVERDUE"] } };

  const [current, previous, outstanding, overdue] = await Promise.all([
    totals({ organizationId: orgId, status: "PAID", paidAt: { $gte: start, $lt: end } }),
    totals({
      organizationId: orgId,
      status: "PAID",
      paidAt: { $gte: previousWindow.start, $lt: previousWindow.end }
    }),
    totals(unpaid),
    totals({ ...unpaid, dueDate: { $lt: startOfToday } })
  ]);

  const revenueChangePercent =
    previous.totalPaise > 0
      ? Number((((current.totalPaise - previous.totalPaise) / previous.totalPaise) * 100).toFixed(2))
      : null; // no previous revenue to compare with

  return {
    month,
    previousMonth,
    currency: "INR",

    revenue: toRupees(current.totalPaise),
    previousMonthRevenue: toRupees(previous.totalPaise),
    revenueChangePercent,

    paidInvoiceCount: current.count,
    previousPaidInvoiceCount: previous.count,

    // These two are "as of" the generation time, not the end of the month
    outstandingAmount: toRupees(outstanding.totalPaise),
    outstandingInvoiceCount: outstanding.count,
    overdueAmount: toRupees(overdue.totalPaise),
    overdueInvoiceCount: overdue.count,
    outstandingAsOf: now.toISOString()
  };
}

// The month that just ended, in IST (for the monthly job)
export function getPreviousMonthKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit"
  }).formatToParts(now);

  const year = parts.find(part => part.type === "year")!.value;
  const month = parts.find(part => part.type === "month")!.value;

  return getPreviousMonth(`${year}-${month}`);
}

export function validateCompletedMonth(month: string) {
  getMonthWindow(month);
}