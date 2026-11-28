import { Router } from "express";
import { signupController, loginController, meController } from "./controller";
import { signupSchema, loginSchema } from "./schema";
import { validate } from "../../middleware/validate";
import { authenticate } from "../../middleware/auth";

const router = Router();

router.post("/signup", validate(signupSchema), signupController);

router.post("/login", validate(loginSchema), loginController);

router.get("/me", authenticate, meController);

export default router;