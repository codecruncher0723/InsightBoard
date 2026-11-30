import { Router } from "express";
import { authenticate } from "../../middleware/auth";
import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import {
  createInvoiceSchema,
  updateInvoiceSchema,
  invoiceListQuerySchema
} from "./schema";
import { idParamSchema } from "../clients/schema";
import * as controller from "./controller";

const router = Router();

router.use(authenticate);

router.get("/", validate(invoiceListQuerySchema, "query"), controller.list);
router.get("/:id", validate(idParamSchema, "params"), controller.getOne);

router.post(
  "/",
  requireRole("OWNER", "ADMIN", "MEMBER"),
  validate(createInvoiceSchema),
  controller.create
);

router.patch(
  "/:id",
  requireRole("OWNER", "ADMIN", "MEMBER"),
  validate(idParamSchema, "params"),
  validate(updateInvoiceSchema),
  controller.update
);

router.delete(
  "/:id",
  requireRole("OWNER", "ADMIN", "MEMBER"),
  validate(idParamSchema, "params"),
  controller.remove
);

export default router;  