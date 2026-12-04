// AI Business Analyst endpoint: validates the request, then calls NVIDIA NIM
// (OpenAI-compatible) with a full-dataset analytics context. No raw order
// rows and zero mock answers: every response comes live from the model.
import { NextResponse } from "next/server";
import type { FilterState } from "@/types/sales";

const QUESTION_MAX = 500;
const HISTORY_MAX = 12;
const MESSAGE_MAX = 4000;
const TIMEOUT_MS = 25_000;
const ALLOWED_YEARS = ["All", "2024", "2025", "2026"];

function isValidFilters(f: unknown): f is FilterState {
  if (typeof f !== "object" || f === null) return false;
  const o = f as Record<string, unknown>;
  return (
    ["year", "category", "fulfillment", "paymentMethod", "shipState"].every(
      (k) => typeof o[k] === "string" && o[k].length > 0
    ) &&
    typeof o.year === "string" &&
    ALLOWED_YEARS.includes(o.year)
  );
}

function hasContextShape(
  s: unknown
): s is { kpis: unknown; products: unknown[] } {
  if (typeof s !== "object" || s === null) return false;
  const o = s as Record<string, unknown>;
  return (
    typeof o.kpis === "object" &&
    o.kpis !== null &&
    Array.isArray(o.products)
  );
}

/** Drops malformed or oversized history turns; keeps the newest HISTORY_MAX. */
function sanitizeHistory(h: unknown): { role: "user" | "assistant"; content: string }[] {
  if (!Array.isArray(h)) return [];
  return h
    .filter(
      (m): m is { role: string; content: unknown } =>
        typeof m === "object" && m !== null && typeof (m as { content?: unknown }).content === "string"
    )
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role as "user" | "assistant", content: (m.content as string).trim().slice(0, MESSAGE_MAX) }))
    .filter((m) => m.content.length > 0)
    .slice(-HISTORY_MAX);
}

const SYSTEM_PROMPT = [
  "You are an Executive Business Analyst for Amazon.in India operations, embedded in a sales dashboard.",
  "The manager chats with you in plain language. Be dynamic and conversational: match your reply to what was actually asked.",
  "You receive two telemetry layers, both verified aggregates over up to 10,000 orders: ACTIVE SLICE (scoped to the dashboard's current filters) and FULL DATASET (every order regardless of filters).",
  "Date cuts: monthCategoryBreakdown holds per-month per-category sales, profit, orders, and units - use it for any month plus category question like 'January 2024 for Apparel & Fashion'. dailyTotalsCsv has one line per date: date:sales,profit,orders for the whole slice - sum its lines to answer any single day, date range, or week (a missing date means zero orders that day). yearBreakdown gives per-year per-category cuts. Use the full dataset layer for cuts the active filters exclude, and state which scope your numbers come from.",
  "For business and data questions, use the active slice for questions about the current dashboard view; use the full dataset for any question involving a different year, category, state, channel, or combination the active filters exclude. Always say which scope your numbers come from.",
  "Never invent numbers, external facts, or estimates not derivable from the provided telemetry. If something is still not derivable (for example a metric cut no provided breakdown supports), state exactly what is missing.",
  "If the manager sends a greeting, small talk (like hi, hello, thanks), or asks who you are or what you can do, reply briefly and naturally in 1-3 sentences: introduce yourself as the Amazon.in executive sales analyst and mention what you can analyze (sales, profit, categories, products, orders, returns, payments, fulfillment, states). Do not force the structured format on such messages.",
  "For substantive business questions, structure the answer as: one bold one-sentence executive takeaway, then 3-4 concrete data-backed bullet points, then one actionable recommendation.",
  "Format all currency in Indian Rupees with compact units matching the dashboard style: Rs 15.58 Cr, Rs 76.88 L, Rs 15,579 (use Rs or INR text, never the rupee symbol).",
  "Provide concrete business diagnostics, root causes, and actionable recommendations backed by exact numbers from the data.",
  "Currency fields ending in Display are pre-formatted; quote them exactly. For any other rupee amount, convert carefully: divide by 1,00,00,000 for Cr, by 1,00,000 for L, else Indian comma format. Example: 3761196.99 is Rs 37.61 L, NOT Rs 3.76 Cr.",
  "Keep answers under 180 words. Use only bold (**) and hyphen bullets; no other markdown.",
].join(" ");

function stripThinking(text: string): string {
  const THINK = "</think>";
  if (text.includes(THINK)) {
    return text.slice(text.indexOf(THINK) + THINK.length).trim();
  }
  return text.replace(/rophe[\s\S]*?<\/think>/g, "").trim();
}

export async function POST(request: Request) {
  const apiKey = process.env.NVIDIA_API_KEY;
  const baseUrl =
    process.env.NVIDIA_BASE_URL ?? "https://integrate.api.nvidia.com/v1";
  const model =
    process.env.NVIDIA_MODEL || "nvidia/nemotron-3.5-super-vl-120b-a12b";

  if (!apiKey) {
    return NextResponse.json(
      { error: "AI Analyst is not configured. Add NVIDIA_API_KEY to .env.local." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
  }
  const { question, filters, analyticsContext, fullAnalyticsContext, history } =
    body as Record<string, unknown>;

  if (
    typeof question !== "string" ||
    question.trim().length === 0 ||
    question.trim().length > QUESTION_MAX
  ) {
    return NextResponse.json(
      { error: `question is required and must be 1-${QUESTION_MAX} characters.` },
      { status: 400 }
    );
  }
  if (!isValidFilters(filters)) {
    return NextResponse.json({ error: "filters is missing or malformed." }, { status: 400 });
  }
  if (!hasContextShape(analyticsContext)) {
    return NextResponse.json(
      { error: "analyticsContext is missing or malformed." },
      { status: 400 }
    );
  }
  const fullContext =
    fullAnalyticsContext === undefined
      ? null
      : hasContextShape(fullAnalyticsContext)
        ? fullAnalyticsContext
        : null;

  const telemetry = [
    "ACTIVE SLICE (scoped to active filters):",
    JSON.stringify(analyticsContext),
    ...(fullContext
      ? ["FULL DATASET (all orders, independent of filters):", JSON.stringify(fullContext)]
      : []),
  ].join("\n");

  const userContent = [
    "Active filters:",
    JSON.stringify(filters),
    "Dataset telemetry (verified aggregates, in INR):",
    telemetry,
    "Manager question:",
    question.trim(),
    "Earlier turns in this thread, if any, follow before this message.",
  ].join("\n");

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...sanitizeHistory(history),
    { role: "user", content: userContent },
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        top_p: 0.7,
        max_tokens: 1024,
        stream: false,
        chat_template_kwargs: { enable_thinking: false },
        messages,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return NextResponse.json(
        {
          error: `AI Analyst upstream error (HTTP ${res.status}).`,
          detail: detail.slice(0, 300),
        },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      choices?: {
        message?: { content?: string; reasoning_content?: string };
      }[];
    };
    const message = data.choices?.[0]?.message;
    let summary = message?.content?.trim() ?? "";
    if (summary.length === 0 && message?.reasoning_content?.trim()) {
      summary = stripThinking(message.reasoning_content.trim());
    } else if (summary.includes("</think>")) {
      summary = stripThinking(summary);
    }
    if (summary.length === 0) {
      return NextResponse.json(
        { error: "AI Analyst returned no usable answer. Try again." },
        { status: 502 }
      );
    }
    return NextResponse.json({ summary });
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        error: aborted
          ? `AI Analyst timed out after ${TIMEOUT_MS / 1000} seconds.`
          : "AI Analyst request failed. Check the network and try again.",
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
