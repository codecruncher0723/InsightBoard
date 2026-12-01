export interface CheckoutResult {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
}

export interface PaymentProvider {
  createCheckout(
    organizationId: string
  ): Promise<CheckoutResult>;

  verifyPayment(
    orderId: string,
    paymentId: string,
    signature: string
  ): boolean;

  verifyWebhook(
    rawBody: Buffer,
    signature: string
  ): boolean;
}