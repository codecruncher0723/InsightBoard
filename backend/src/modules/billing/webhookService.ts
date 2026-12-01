import PaymentEvent from "../../../models/PaymentEvet";
import Subscription from "../../../models/Subscription";
import { Organization } from "../../../models/index";
import { paymentProvider } from "./providers";

export async function processWebhook(
    rawBody: Buffer,
    signature: string,
    eventId: string
) {
    if (!paymentProvider.verifyWebhook(rawBody, signature)) {
        throw new Error("Invalid webhook signature");
    }

    const payload = JSON.parse(rawBody.toString("utf8"));

    const eventType = payload.event;

    const existing = await PaymentEvent.findOne({
        eventId
    });

    if (existing?.status === "PROCESSED") {
        return { duplicate: true };
    }

    if (existing?.status === "PROCESSING") {
        return { duplicate: true };
    }

    if (!existing) {
        try {
            await PaymentEvent.create({
                eventId,
                provider: "RAZORPAY",
                eventType,
                status: "PROCESSING"
            });
        } catch (error: any) {
            if (error.code === 11000) {
                return { duplicate: true };
            }

            throw error;
        }
    } else {
        existing.status = "PROCESSING";
        existing.eventType = eventType;
        await existing.save();
    }

    try {
        if (eventType === "order.paid") {
            const order = payload.payload.order.entity;
            if (
                order.amount !== Number(process.env.RAZORPAY_PRO_AMOUNT) ||
                order.currency !== "INR"
            ) {
                throw new Error("Invalid order amount or currency");
            }

            const organizationId = order.notes?.organizationId;

            if (!organizationId) {
                throw new Error("Organization ID missing from order");
            }

            const subscription = await Subscription.findOne({
                organizationId,
                provider: "RAZORPAY",
                providerOrderId: order.id
            });

            if (!subscription) {
                throw new Error("Subscription order record not found");
            }

            if (subscription.plan !== "PRO") {
                await Subscription.findOneAndUpdate(
                    {
                        organizationId,
                        providerOrderId: order.id
                    },
                    {
                        status: "active",
                        plan: "PRO"
                    }
                );

                await Organization.findByIdAndUpdate(
                    organizationId,
                    { plan: "PRO" }
                );
            }
        }

        await PaymentEvent.findOneAndUpdate(
            { eventId },
            {
                status: "PROCESSED",
                processedAt: new Date()
            }
        );

        return { duplicate: false };
    } catch (error) {
        await PaymentEvent.findOneAndUpdate(
            { eventId },
            { status: "FAILED" }
        );

        throw error;
    }
}