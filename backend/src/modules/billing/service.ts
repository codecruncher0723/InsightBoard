import { Organization, PaymentOrder, PaymentEvent } from "../../../models";
import { AppError } from "../../errors";
import { paymentProvider } from "./providers";

export async function createCheckout(organizationId: string) {
  const organization = await Organization.findById(organizationId);

  if (!organization) {
    throw new AppError(404, "Organization not found");
  }

  if (organization.plan === "PRO") {
    throw new AppError(409, "Organization is already PRO");
  }

  const checkout = await paymentProvider.createCheckout(organizationId);

  // One record per order, so a second checkout never overwrites the first
  await PaymentOrder.create({
    organizationId,
    orderId: checkout.orderId,
    amount: checkout.amount
  });

  return checkout;
}

export async function verifyCheckoutPayment(
  organizationId: string,
  orderId: string,
  paymentId: string,
  signature: string
) {
  // The order must belong to the caller's organization (from the token)
  const order = await PaymentOrder.findOne({ orderId, organizationId });

  if (!order) {
    throw new AppError(404, "Order not found");
  }

  if (!paymentProvider.verifyPayment(orderId, paymentId, signature)) {
    throw new AppError(400, "Invalid payment signature");
  }

  await activatePro(orderId, paymentId);

  return { success: true, plan: "PRO" };
}

// Safe to run more than once: the second run changes nothing
async function activatePro(orderId: string, paymentId: string) {
  // The organization comes from our own record, never from the request
  const order = await PaymentOrder.findOneAndUpdate(
    { orderId },
    { status: "PAID", paymentId },
    { new: true }
  );

  if (!order) {
    throw new AppError(404, "Order not found");
  }

  await Organization.updateOne({ _id: order.organizationId }, { plan: "PRO" });
}

export async function handleWebhook(
  rawBody: Buffer,
  signature: string,
  eventId: string | undefined
) {
  if (!paymentProvider.verifyWebhook(rawBody, signature)) {
    throw new AppError(400, "Invalid webhook signature");
  }

  // Events we don't act on still get a 200, so Razorpay stops retrying them
  if (!eventId || (await PaymentEvent.exists({ eventId }))) {
    return;
  }

  const event = JSON.parse(rawBody.toString("utf8"));
  const payment = event?.payload?.payment?.entity;

  if (["payment.captured", "order.paid"].includes(event?.event) && payment?.order_id) {
    // An unknown order (not created by us) is ignored
    if (await PaymentOrder.exists({ orderId: payment.order_id })) {
      await activatePro(payment.order_id, payment.id);
    }
  }

  // Recorded after the upgrade, so a failed upgrade is retried
  await PaymentEvent.updateOne({ eventId }, { $setOnInsert: { eventId } }, { upsert: true });
}