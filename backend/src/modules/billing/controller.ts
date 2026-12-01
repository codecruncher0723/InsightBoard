import { Request, Response, NextFunction } from "express";
import { AppError } from "../../errors";
import { createCheckout, verifyCheckoutPayment, handleWebhook } from "./service";

export async function createOrder(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await createCheckout(req.auth!.organizationId);

    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function verifyPayment(req: Request, res: Response, next: NextFunction) {
  try {
    // Already checked by validate(verifyPaymentSchema)
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const result = await verifyCheckoutPayment(
      req.auth!.organizationId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    );

    res.json(result);
  } catch (error) {
    next(error);
  }
}

// Called by Razorpay, not by a logged-in user, so there is no req.auth here.
// req.body is the raw Buffer because this route uses express.raw().
export async function webhook(req: Request, res: Response, next: NextFunction) {
  try {
    const signature = req.header("x-razorpay-signature");

    if (!signature || !Buffer.isBuffer(req.body)) {
      throw new AppError(400, "Invalid webhook request");
    }

    await handleWebhook(req.body, signature, req.header("x-razorpay-event-id"));

    res.status(200).json({ received: true });
  } catch (error) {
    next(error);
  }
}
