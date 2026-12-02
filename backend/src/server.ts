import "dotenv/config";
import app from "./app";
import { connectDB } from "./config/db";
import { startAiSummaryJob } from "./modules/aiSummary/job";

const PORT = Number(process.env.PORT) || 5000;

async function startServer(): Promise<void> {
  await connectDB();
  startAiSummaryJob();

  const server = app.listen(PORT, () => {
    console.log(`InsightBoard API running on port ${PORT}`);
  });

  server.on("error", error => {
    console.error("Server error:", error);
    process.exit(1);
  });
}

startServer().catch((error: unknown) => {
  console.error("Server startup failed:", error);
  process.exit(1);
});