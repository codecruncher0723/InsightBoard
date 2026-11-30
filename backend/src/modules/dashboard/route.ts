import { Router } from "express";
import { authenticate } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { dashboardQuerySchema } from "./schema";
import { overview } from "./controller";

const router = Router();

router.use(authenticate);

// No requireRole: every role, including VIEWER, can read the dashboard
router.get("/overview", validate(dashboardQuerySchema, "query"), overview);

export default router;