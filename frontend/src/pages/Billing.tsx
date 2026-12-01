import { useState } from "react";
import api from "../api/axios";

interface CheckoutData {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
}

export default function Billing() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function upgrade() {
    try {
      setLoading(true);
      setMessage("");
      setError("");

      const { data } = await api.post<CheckoutData>(
        "/billing/order"
      );

      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        order_id: data.orderId,
        name: "InsightBoard",
        description: "Upgrade to PRO",
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await api.post("/billing/verify", response);

            setMessage(
              "Payment verified. PRO is now activated!"
            );

            window.location.reload();
          } catch (err: any) {
            setError(
              err.response?.data?.message ||
              "Payment verification failed"
            );
          }
        }
      };

      const checkout = new window.Razorpay(options);

      checkout.open();
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        "Unable to start checkout"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="billing-page">
      <h1>Billing & Subscription</h1>

      <div className="billing-card">
        <h2>InsightBoard PRO</h2>

        <h3>₹499 / month</h3>

        <p>
          Unlock AI monthly summaries and premium
          analytics features.
        </p>

        <ul>
          <li>All FREE features</li>
          <li>AI monthly summary</li>
          <li>Premium insights</li>
        </ul>

        <button
          onClick={upgrade}
          disabled={loading}
        >
          {loading ? "Starting Checkout..." : "Upgrade to PRO"}
        </button>

        {message && <p>{message}</p>}
        {error && <p>{error}</p>}
      </div>
    </div>
  );
}