import AiSummary from "../../../models/AiSummary";
import { Organization } from "../../../models/index";
import { gemini } from "../../config/gemini";
import {
  collectMonthlyMetrics,
  validateCompletedMonth
} from "./metrics";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

async function claimSummary(
  organizationId: string,
  month: string
) {
  const existing = await AiSummary.findOne({
    organizationId,
    month
  });

  if (existing?.status === "COMPLETED") {
    return {
      record: existing,
      claimed: false
    };
  }

  const staleBefore = new Date(
    Date.now() - 15 * 60 * 1000
  );

  const existingUpdatedAt = existing?.get(
    "updatedAt"
  ) as Date | undefined;

  if (
    existing?.status === "PROCESSING" &&
    existingUpdatedAt &&
    existingUpdatedAt.getTime() > staleBefore.getTime()
  ) {
    return {
      record: existing,
      claimed: false
    };
  }
  if (existing) {
    const claimed = await AiSummary.findOneAndUpdate(
      {
        _id: existing._id,
        $or: [
          { status: "FAILED" },
          {
            status: "PROCESSING",
            updatedAt: { $lt: staleBefore }
          }
        ]
      },
      {
        $set: {
          status: "PROCESSING",
          errorMessage: null
        }
      },
      { new: true }
    );

    if (claimed) {
      return {
        record: claimed,
        claimed: true
      };
    }

    return {
      record: await AiSummary.findOne({
        organizationId,
        month
      }),
      claimed: false
    };
  }

  try {
    const created = await AiSummary.create({
      organizationId,
      month,
      status: "PROCESSING",
      provider: "GEMINI",
      aiModel: MODEL // CHANGED: was `model`, renamed to match the schema
    });

    return {
      record: created,
      claimed: true
    };
  } catch (error: any) {
    if (error.code === 11000) {
      return {
        record: await AiSummary.findOne({
          organizationId,
          month
        }),
        claimed: false
      };
    }

    throw error;
  }
}

export async function generateSummaryForOrganization(
  organizationId: string,
  month: string
) {
  validateCompletedMonth(month);

  const organization = await Organization.findOne({
    _id: organizationId,
    plan: "PRO"
  }).select("_id");

  if (!organization) {
    throw new Error("PRO plan required");
  }

  const claim = await claimSummary(
    organizationId,
    month
  );

  if (!claim.claimed) {
    return claim.record;
  }

  try {
    const metrics = await collectMonthlyMetrics(
      organizationId,
      month
    );

    const response = await gemini.models.generateContent({
      model: MODEL,
      contents: JSON.stringify(metrics, null, 2),
      config: {
        maxOutputTokens: 700,
        systemInstruction: `
You are a business analytics assistant for a freelancer
or small agency.

Analyze only the financial metrics provided in the input.

Write a concise monthly business summary with these sections:

1. Revenue Performance
2. Invoice Performance
3. Outstanding Payments
4. Key Observations
5. Recommended Actions

Rules:
- All amounts are in Indian Rupees (INR).
- Use the supplied numbers accurately.
- Do not invent figures, clients, causes, or trends.
- If previous month revenue is zero, say that a percentage
  comparison is unavailable.
- Distinguish outstanding balances from overdue balances.
- Outstanding and overdue amounts are a snapshot at the
  supplied outstandingAsOf date.
- Do not claim that an invoice is overdue unless the supplied
  metrics support it.
- Keep recommendations practical and concise.
- If there is insufficient data, state that clearly.
- Do not provide legal, tax, or investment advice.
        `
      }
    });

    // ADDED: reject truncated output instead of saving a cut-off summary as COMPLETED
    if (response.candidates?.[0]?.finishReason === "MAX_TOKENS") {
      throw new Error("AI summary was truncated (incomplete response)");
    }

    const summaryText = response.text?.trim();

    if (!summaryText) {
      throw new Error("AI returned an empty summary");
    }

    // CHANGED: only save if this worker still owns the PROCESSING claim
    const savedSummary = await AiSummary.findOneAndUpdate(
      {
        organizationId,
        month,
        status: "PROCESSING" // ADDED: stops a stale worker overwriting a newer result
      },
      {
        summaryText,
        metrics,
        status: "COMPLETED",
        provider: "GEMINI",
        aiModel: MODEL, // CHANGED: was `model`
        generatedAt: new Date(),
        errorMessage: null
      },
      { new: true }
    );

    // ADDED: if the claim was lost, return whatever is currently stored
    if (!savedSummary) {
      return AiSummary.findOne({ organizationId, month });
    }

    return savedSummary;
  } catch (error) {
    console.error("AI summary generation failed:", error);

    // CHANGED: wrapped so a DB failure here doesn't hide the original error
    try {
      await AiSummary.findOneAndUpdate(
        {
          organizationId,
          month,
          status: "PROCESSING"
        },
        {
          status: "FAILED",
          errorMessage: "AI summary generation failed"
        }
      );
    } catch (updateError) {
      console.error("Failed to mark summary as FAILED:", updateError);
    }

    throw error;
  }
}

export async function getSummaryForOrganization(
  organizationId: string,
  month: string
) {
  validateCompletedMonth(month);

  return AiSummary.findOne({
    organizationId,
    month
  }).lean();
}