import mongoose, { Schema } from "mongoose";

const subscriptionSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      unique: true
    },
    provider: {
      type: String,
      enum: ["RAZORPAY"],
      required: true
    },
    providerCustomerId: {
      type: String
    },
    providerSubscriptionId: {
      type: String
    },
    providerOrderId: {
      type: String
    },
    status: {
      type: String,
      enum: [
        "active",
        "pending",
        "past_due",
        "cancelled",
        "halted",
        "completed"
      ],
      default: "pending"
    },
    plan: {
      type: String,
      enum: ["FREE", "PRO"],
      default: "FREE"
    },
    currentPeriodEnd: {
      type: Date
    }
  },
  { timestamps: true }
);

export default mongoose.model(
  "Subscription",
  subscriptionSchema
);