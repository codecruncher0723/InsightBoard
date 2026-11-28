import express from "express";
import mongoose from "mongoose";
import authRoutes from "./modules/auth/routes";
import { errorHandler } from "./middleware/errorHandler";

const app = express();

app.use(express.json());

app.get("/health", (_req, res) => {
  const databaseStatus =
    mongoose.connection.readyState === 1 ? "connected" : "disconnected";

  res.status(databaseStatus === "connected" ? 200 : 503).json({
    status: databaseStatus === "connected" ? "ok" : "error",
    service: "InsightBoard API",
    database: databaseStatus
  });
});

app.use("/auth", authRoutes);

app.use(errorHandler);

export default app;