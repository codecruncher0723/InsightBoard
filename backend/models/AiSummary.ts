import mongoose, { Schema } from "mongoose";

const aiSummarySchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true
    },

    // CHANGED: enforces YYYY-MM format so the unique index can't be bypassed by "2026-1" vs "2026-01"
    month: {
      type: String,
      required: true,
      match: [/^\d{4}-(0[1-9]|1[0-2])$/, "month must be in YYYY-MM format"]
    },

    summaryText: {
      type: String,
      default: ""
    },

    metrics: {
      type: Schema.Types.Mixed,
      default: {}
    },

    status: {
      type: String,
      enum: ["PROCESSING", "COMPLETED", "FAILED"],
      default: "PROCESSING"
    },

    provider: {
      type: String,
      enum: ["GEMINI"],
      default: "GEMINI"
    },

    // CHANGED: renamed from "model" because it's a reserved Mongoose path
    aiModel: {
      type: String,
      required: true
    },

    // CHANGED: required automatically when status is COMPLETED
    generatedAt: {
      type: Date,
      required: function () {
        return this.status === "COMPLETED";
      }
    },

    // CHANGED: required automatically when status is FAILED
    errorMessage: {
      type: String,
      required: function () {
        return this.status === "FAILED";
      }
    },

    // ADDED: lets you detect jobs stuck in PROCESSING (e.g. after a crash) and retry them
    processingStartedAt: {
      type: Date
    }
  },
  { timestamps: true }
);

aiSummarySchema.index(
  { organizationId: 1, month: 1 },
  { unique: true }
);

// CHANGED: prevents OverwriteModelError in hot-reload environments
export default mongoose.models.AiSummary || mongoose.model("AiSummary", aiSummarySchema);