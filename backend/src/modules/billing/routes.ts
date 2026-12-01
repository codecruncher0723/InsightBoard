import { Router } from "express";
import { authenticate } from "../../middleware/auth";
import { requireRole } from "../../middleware/requireRole";
import {
  createOrder,
  verifyPayment
} from "./controller";

const router = Router();

router.use(authenticate);

router.post(
  "/order",
  requireRole("OWNER", "ADMIN"),
  createOrder
);

router.post(
  "/verify",
  requireRole("OWNER", "ADMIN"),
  verifyPayment
);

export default router;