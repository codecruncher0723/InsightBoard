import { Router } from "express";
import multer from "multer";
import { authenticate } from "../../middleware/auth";
import { requireRole } from "../../middleware/requireRole";
import { AppError } from "../../errors";
import { importCsv } from "./importController";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!file.originalname.toLowerCase().endsWith(".csv")) {
      return callback(new AppError(400, "Only CSV files are allowed"));
    }

    callback(null, true);
  }
});

router.post(
  "/import",
  authenticate,
  requireRole("OWNER", "ADMIN", "MEMBER"),
  upload.single("file"),
  importCsv
);

export default router;