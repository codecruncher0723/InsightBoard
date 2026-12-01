import { Request, Response } from "express";
import { processWebhook } from "./webhookService";

export async function razorpayWebhook(
  req: Request,
  res: Response
) {
  const signature = req.headers["x-razorpay-signature"];

  const eventId = req.headers["x-razorpay-event-id"];

  if (!signature || !eventId) {
    return res.status(400).json({
      message: "Missing webhook signature or event ID"
    });
  }

  try {
    await processWebhook(
      req.body,
      signature as string,
      eventId as string
    );

    return res.status(200).json({
      received: true
    });
  } catch (error) {
    console.error("Razorpay webhook error:", error);

    return res.status(400).json({
      message: "Webhook processing failed"
    });
  }
}