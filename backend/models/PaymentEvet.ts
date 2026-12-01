import mongoose, { Schema } from "mongoose";

export const paymentEventSchema = new Schema(
  {
    eventId: {
      type: String,
      required: true,
      unique: true
    },
    provider: {
      type: String,
      enum: ["RAZORPAY"],
      required: true
    },
    eventType: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: ["PROCESSING", "PROCESSED", "FAILED"],
      default: "PROCESSING"
    },
    processedAt: {
      type: Date
    }
  },
  { timestamps: true }
);

paymentEventSchema.index(
  { eventId: 1 },
  { unique: true }
);

export default mongoose.model(
  "PaymentEvent",
  paymentEventSchema
);