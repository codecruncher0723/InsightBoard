import mongoose from "mongoose";
import { Invoice } from "../../../models";
import type { DashboardQuery } from "./schema";

const DAY_MS = 86400000;
const UNPAID = ["SENT", "OVERDUE"];

export async function getDashboard(organizationId: string, filters: DashboardQuery) {
  // Aggregations do not cast strings to ObjectIds, so do it here
  const orgId = new mongoose.Types.ObjectId(organizationId);

  const base: {
    organizationId: mongoose.Types.ObjectId;
    clientId?: mongoose.Types.ObjectId;
  } = { organizationId: orgId };

  if (filters.clientId) {
    base.clientId = new mongoose.Types.ObjectId(filters.clientId);
  }

  // Inclusive day range: from 00:00 UTC on "from" up to (not including) the day after "to"
  const start = filters.from ? new Date(`${filters.from}T00:00:00.000Z`) : undefined;
  const endExclusive = filters.to
    ? new Date(new Date(`${filters.to}T00:00:00.000Z`).getTime() + DAY_MS)
    : undefined;

  // Overdue means due before today (an invoice due today is not overdue yet)
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  function dateFilter(field: "dueDate" | "paidAt", upperLimit?: Date) {
    const condition: { $gte?: Date; $lt?: Date } = {};

    if (start) {
      condition.$gte = start;
    }

    const end =
      upperLimit && (!endExclusive || upperLimit < endExclusive) ? upperLimit : endExclusive;

    if (end) {
      condition.$lt = end;
    }

    return Object.keys(condition).length > 0 ? { [field]: condition } : {};
  }

  const revenueMatch = { ...base, status: "PAID", ...dateFilter("paidAt") };
  const outstandingMatch = { ...base, status: { $in: UNPAID }, ...dateFilter("dueDate") };
  const overdueMatch = { ...base, status: { $in: UNPAID }, ...dateFilter("dueDate", today) };
  const lateMatch = {
    ...base,
    status: "PAID",
    ...dateFilter("paidAt"),
    $expr: { $gt: ["$paidAt", "$dueDate"] }
  };

  const [revenueResult, outstandingResult, overdueResult, monthlyRevenue, latePayingClients] =
    await Promise.all([
      Invoice.aggregate([
        { $match: revenueMatch },
        { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
      ]),

      Invoice.aggregate([
        { $match: outstandingMatch },
        { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
      ]),

      Invoice.aggregate([
        { $match: overdueMatch },
        { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
      ]),

      // Revenue is counted in the month the money arrived (paidAt)
      Invoice.aggregate([
        { $match: revenueMatch },
        {
          $group: {
            _id: { year: { $year: "$paidAt" }, month: { $month: "$paidAt" } },
            revenue: { $sum: "$amount" },
            invoiceCount: { $sum: 1 }
          }
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } }
      ]),

      // Clients who pay after the due date
      Invoice.aggregate([
        { $match: lateMatch },
        {
          $group: {
            _id: "$clientId",
            lateCount: { $sum: 1 },
            lateAmount: { $sum: "$amount" },
            avgDaysLate: {
              $avg: { $divide: [{ $subtract: ["$paidAt", "$dueDate"] }, DAY_MS] }
            }
          }
        },
        { $sort: { lateCount: -1, avgDaysLate: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: "clients",
            localField: "_id",
            foreignField: "_id",
            pipeline: [
              { $match: { organizationId: orgId } },
              { $project: { name: 1, email: 1 } }
            ],
            as: "client"
          }
        },
        { $unwind: "$client" },
        {
          $project: {
            _id: 0,
            clientId: "$_id",
            clientName: "$client.name",
            email: "$client.email",
            lateCount: 1,
            lateAmount: 1,
            avgDaysLate: { $round: ["$avgDaysLate", 1] }
          }
        }
      ])
    ]);

  const revenue = revenueResult[0] ?? { total: 0, count: 0 };
  const outstanding = outstandingResult[0] ?? { total: 0, count: 0 };
  const overdue = overdueResult[0] ?? { total: 0, count: 0 };

  return {
    summary: {
      totalRevenue: revenue.total,
      paidInvoiceCount: revenue.count,
      totalOutstanding: outstanding.total,
      outstandingInvoiceCount: outstanding.count,
      overdueAmount: overdue.total,
      overdueCount: overdue.count
    },

    monthlyRevenue: monthlyRevenue.map(item => ({
      year: item._id.year,
      month: item._id.month,
      revenue: item.revenue,
      invoiceCount: item.invoiceCount
    })),

    latePayingClients
  };
}