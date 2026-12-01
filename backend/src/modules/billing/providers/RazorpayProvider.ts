import Razorpay from "razorpay";
import crypto from "crypto";
import type { PaymentProvider, CheckoutResult } from "./PaymentProvider";

function required(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is missing`);
  }

  return value;
}

function hmacHex(secret: string, data: string | Buffer): string {
  return crypto.createHmac("sha256", secret).update(data).digest("hex");
}

// Constant-time comparison; wrong-length or non-hex input is simply "not a match"
function signatureMatches(expectedHex: string, signature: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(expectedHex, "hex"),
    Buffer.from(signature, "hex")
  );
}

export class RazorpayProvider implements PaymentProvider {
  private razorpay: Razorpay;
  private keyId: string;
  private keySecret: string;

  constructor() {
    this.keyId = required("RAZORPAY_KEY_ID");
    this.keySecret = required("RAZORPAY_KEY_SECRET");

    this.razorpay = new Razorpay({
      key_id: this.keyId,
      key_secret: this.keySecret
    });
  }

  async createCheckout(organizationId: string): Promise<CheckoutResult> {
    // Price is decided on the server, never sent by the browser
    const amount = Number(process.env.RAZORPAY_PRO_AMOUNT || 49900);

    if (!Number.isInteger(amount) || amount < 100) {
      throw new Error("RAZORPAY_PRO_AMOUNT must be a whole number of paise (minimum 100)");
    }

    const order = await this.razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `org_${organizationId}`, // Razorpay allows at most 40 characters
      notes: { organizationId, plan: "PRO" }
    });

    return {
      orderId: order.id,
      amount: Number(order.amount),
      currency: order.currency,
      keyId: this.keyId
    };
  }

  // Signature of "orderId|paymentId", made with the key secret
  verifyPayment(orderId: string, paymentId: string, signature: string): boolean {
    return signatureMatches(hmacHex(this.keySecret, `${orderId}|${paymentId}`), signature);
  }

  // Signature of the raw request body, made with the webhook secret (a different secret)
  verifyWebhook(rawBody: Buffer, signature: string): boolean {
    return signatureMatches(
      hmacHex(required("RAZORPAY_WEBHOOK_SECRET"), rawBody),
      signature
    );
  }
}