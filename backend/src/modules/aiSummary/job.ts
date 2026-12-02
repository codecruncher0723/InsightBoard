import cron from "node-cron";
import {Organization} from "../../../models/index";
import { generateSummaryForOrganization } from "./service";
import { getPreviousMonthKey } from "./metrics";

let started = false;

export function startAiSummaryJob() {
  if (started) return;

  started = true;

  const expression =
    process.env.AI_SUMMARY_CRON || "0 2 1 * *";

  cron.schedule(
    expression,
    async () => {
      console.log("Starting monthly AI summary job");

      const month = getPreviousMonthKey();

      try {
        const organizations = await Organization.find({
          plan: "PRO"
        })
          .select("_id")
          .lean();

        for (const organization of organizations) {
          try {
            await generateSummaryForOrganization(
              organization._id.toString(),
              month
            );

            console.log(
              `AI summary processed for organization ${organization._id}`
            );
          } catch (error) {
            console.error(
              `AI summary failed for organization ${organization._id}:`,
              error
            );
          }
        }

        console.log(
          `Monthly AI summary job completed for ${month}`
        );
      } catch (error) {
        console.error("Monthly AI summary job failed:", error);
      }
    },
    {
      name: "monthly-ai-summary",
      timezone: "Asia/Kolkata",
      noOverlap: true
    }
  );

  console.log(
    `Monthly AI summary scheduler started: ${expression}`
  );
}