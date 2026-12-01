import { Router } from "express";
import { razorpayWebhook } from "./webhookController";

const router = Router();

router.post("/", razorpayWebhook);

export default router;