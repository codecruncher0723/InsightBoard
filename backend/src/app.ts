import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import authRoutes from "./modules/auth/routes";
import clientRoutes from "./modules/clients/route";
import projectRoutes from "./modules/projects/route";
import invoiceRoutes from "./modules/invoices/route";
import invoiceImportRoutes from "./modules/invoices/importRoute";
import { errorHandler } from "./middleware/errorHandler";
import dashboardRoutes from "./modules/dashboard/route";

const app = express();

app.use(cors({
  origin: "http://localhost:5173"
}));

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
app.use("/clients", clientRoutes);
app.use("/projects", projectRoutes);
app.use("/invoices", invoiceImportRoutes);
app.use("/invoices", invoiceRoutes);
app.use("/dashboard", dashboardRoutes);

app.use(errorHandler);

export default app;
