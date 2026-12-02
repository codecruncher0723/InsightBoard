import { useCallback, useEffect, useState } from "react";
import api from "../api/axios";

interface SummaryData {
    month: string;
    status: "PROCESSING" | "COMPLETED" | "FAILED" | "NOT_GENERATED";
    summaryText?: string | null;
    generatedAt?: string;
    errorMessage?: string;
}

function getPreviousMonth() {
    const date = new Date();

    date.setDate(1);
    date.setMonth(date.getMonth() - 1);

    return `${date.getFullYear()}-${String(
        date.getMonth() + 1
    ).padStart(2, "0")}`;
}

export default function AiSummary() {
    const [month, setMonth] = useState(getPreviousMonth());
    const [summary, setSummary] = useState<SummaryData | null>(null);
    const [loading, setLoading] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState("");

    const loadSummary = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/ai-summary", {
                params: { month }
            });

            setSummary(response.data);
        } catch (err: any) {
            setError(
                err.response?.data?.message ||
                "Unable to load AI summary"
            );
        } finally {
            setLoading(false);
        }
    }, [month]);

    async function generateSummary() {
        try {
            setGenerating(true);
            setError("");

            const response = await api.post(
                "/ai-summary/generate",
                null,
                { params: { month } }
            );

            setSummary(response.data);

            if (response.data.status === "COMPLETED") {
                setError("");
            }
        } catch (err: any) {
            setError(
                err.response?.data?.message ||
                "Unable to generate AI summary"
            );
        } finally {
            setGenerating(false);
        }
    }

    useEffect(() => {
        void loadSummary();
    }, [loadSummary]);

    return (
        <div className="ai-summary-page">
            <div className="ai-summary-header">
                <div>
                    <h1>AI Monthly Summary</h1>
                    <p>
                        Understand your organization's financial
                        performance with AI-powered insights.
                    </p>
                </div>

                <label>
                    Select month
                    <input
                        type="month"
                        value={month}
                        max={getPreviousMonth()}
                        onChange={(event) => setMonth(event.target.value)}
                    />
                </label>
            </div>

            <div className="ai-summary-card">
                <h2>Business Performance</h2>

                {loading && <p>Loading summary...</p>}

                {!loading &&
                    summary?.status === "NOT_GENERATED" && (
                        <div>
                            <p>
                                No AI summary has been generated for this
                                month yet.
                            </p>

                            <button
                                onClick={generateSummary}
                                disabled={generating}
                            >
                                {generating
                                    ? "Generating..."
                                    : "Generate AI Summary"}
                            </button>
                        </div>
                    )}

                {summary?.status === "PROCESSING" && (
                    <p>
                        Your summary is currently being generated.
                        Please refresh shortly.
                    </p>
                )}

                {summary?.status === "FAILED" && (
                    <div>
                        <p>
                            Previous generation failed. You can retry.
                        </p>

                        <button
                            onClick={generateSummary}
                            disabled={generating}
                        >
                            {generating ? "Retrying..." : "Retry Summary"}
                        </button>
                    </div>
                )}

                {summary?.status === "COMPLETED" && (
                    <div>
                        <p className="ai-summary-date">
                            Generated:{" "}
                            {summary.generatedAt
                                ? new Date(summary.generatedAt).toLocaleString()
                                : "Date unavailable"}
                        </p>

                        <pre className="ai-summary-text">
                            {summary.summaryText}
                        </pre>
                    </div>
                )}

                {error && <p className="ai-summary-error">{error}</p>}
            </div>

            <p className="ai-summary-note">
                AI-generated observations are informational.
                Verify financial figures against your dashboard.
            </p>
        </div>
    );
}