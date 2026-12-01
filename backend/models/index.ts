import mongoose, { Schema, model } from "mongoose";
import PaymentEvent from "./PaymentEvet";
import Subscription from "./Subscription";

const UserSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true }
}, { timestamps: { createdAt: true, updatedAt: false } });

const OrganizationSchema = new Schema({
  name: { type: String, required: true, trim: true },
  plan: { type: String, enum: ["FREE", "PRO"], default: "FREE" }
}, { timestamps: { createdAt: true, updatedAt: false } });

const MembershipSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  role: { type: String, enum: ["OWNER", "ADMIN", "MEMBER", "VIEWER"], required: true }
}, { timestamps: false });

MembershipSchema.index({ userId: 1, organizationId: 1 }, { unique: true });

const ClientSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, trim: true, lowercase: true }
}, { timestamps: false });

ClientSchema.index({ organizationId: 1 });

const ProjectSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
  name: { type: String, required: true },
  status: { type: String, enum: ["ACTIVE", "COMPLETED", "ON_HOLD"], default: "ACTIVE" }
}, { timestamps: false });

ProjectSchema.index({ organizationId: 1, clientId: 1 });

const InvoiceSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
  amount: { type: Number, required: true, min: 0, validate: { validator: Number.isSafeInteger, message: "amount must be a whole number (paise)" } },
  status: { type: String, enum: ["DRAFT", "SENT", "PAID", "OVERDUE"], default: "DRAFT" },
  dueDate: { type: Date, required: true },
  paidAt: { type: Date, default: null }
}, { timestamps: false });

InvoiceSchema.index({ organizationId: 1, dueDate: 1 });
InvoiceSchema.index({ organizationId: 1, status: 1 });

const AiSummarySchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
  summaryText: { type: String, required: true }
}, { timestamps: false });

AiSummarySchema.index({ organizationId: 1, month: 1 }, { unique: true });

const PaymentOrderSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  orderId: { type: String, required: true, unique: true },
  paymentId: { type: String },
  amount: { type: Number, required: true }, // paise
  status: { type: String, enum: ["CREATED", "PAID"], default: "CREATED" }
}, { timestamps: { createdAt: true, updatedAt: false } });

export const PaymentOrder = model("PaymentOrder", PaymentOrderSchema);
export { PaymentEvent, Subscription };
export const User = model("User", UserSchema);
export const Organization = model("Organization", OrganizationSchema);
export const Membership = model("Membership", MembershipSchema);
export const Client = model("Client", ClientSchema);
export const Project = model("Project", ProjectSchema);
export const Invoice = model("Invoice", InvoiceSchema);
export const AiSummary = model("AiSummary", AiSummarySchema);