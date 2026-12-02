import { Router } from "express";
import { authenticate } from "../../middleware/auth";
import { requireRole } from "../../middleware/requireRole";
import { requirePro } from "../../middleware/requirePro";

import {
  getMonthlySummary,
  generateMonthlySummary
} from "./controller";

const router = Router();

router.use(authenticate);
router.use(requirePro);

router.get(
  "/",
  getMonthlySummary
);

router.post(
  "/generate",
  requireRole("OWNER"),
  generateMonthlySummary
);

export default router;