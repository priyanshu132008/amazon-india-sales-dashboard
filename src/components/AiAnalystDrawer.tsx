// Accessible AI Analyst slide-over: context pills, preset questions,
// multi-turn chat, and executive PDF export. No markdown dependency.
"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, FileDown, FileText, RotateCcw, Trash2, X } from "lucide-react";
import { downloadAnalystPdf } from "@/lib/exportAnalystPdf";
import { formatINRCompact, formatIndianNumber } from "@/lib/analytics";
import type { AnalyticsContext, FilterState } from "@/types/sales";

type AiAnalystDrawerProps = {
  open: boolean;
  onClose: () => void;
  filters: FilterState;
  context: AnalyticsContext;
  fullContext: AnalyticsContext;
};

type ChatMessage = { role: "user" | "assistant"; content: string };

const PRESET_QUESTIONS = [
  "Where are we leaking the most margin or lost sales right now?",
  "Which categories and states should we prioritize to maximize profit?",
  "How do return and cancellation rates impact our net revenue?",
  "What is the strongest payment & fulfillment channel mix?",
];

const EXEC_AUDIT_PROMPT =
  "Generate a full executive report for the current filtered slice: overall performance summary, top growth drivers, margin and return/cancellation leaks, and 3 strategic actions.";

const FILTER_PILLS: { key: keyof FilterState; label: string }[] = [
  { key: "year", label: "Year" },
  { key: "category", label: "Category" },
  { key: "fulfillment", label: "Fulfillment" },
  { key: "paymentMethod", label: "Payment" },
  { key: "shipState", label: "State" },
];

/** Renders **bold** and hyphen/numbered bullets from plain model text. */
function richSegments(line: string) {
  return line.split(/\*\*(.+?)\*\*/g).map((seg, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-bold text-ink">
        {seg}
      </strong>
    ) : (
      <span key={i}>{seg}</span>
    )
  );
}

function RichText({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length > 0) {
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="mt-1.5 list-disc space-y-1 pl-5">
          {bullets.map((b, i) => (
            <li key={i}>{richSegments(b)}</li>
          ))}
        </ul>
      );
      bullets = [];
    }
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const bulletMatch = line.match(/^(?:[-•*]|\d+\.)\s+(.*)$/);
    if (bulletMatch) {
      bullets.push(bulletMatch[1]);
    } else {
      flush();
      if (line.length > 0) {
        blocks.push(
          <p key={`p-${blocks.length}`} className="mt-1.5 first:mt-0">
            {richSegments(line)}
          </p>
        );
      }
    }
  }
  flush();
  return <div className="text-sm leading-relaxed text-muted">{blocks}</div>;
}

export default function AiAnalystDrawer({
  open,
  onClose,
  filters,
  context,
  fullContext,
}: AiAnalystDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef<string | null>(null);

  // Focus on open, Escape to close, restore focus on close.
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    drawerRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  /** Calls /api/insights with the sanitized thread history. */
  const callInsights = async (
    clean: string,
    thread: ChatMessage[]
  ): Promise<{ answer?: string; error?: string }> => {
    try {
      const res = await fetch("/api/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: clean,
          filters,
          analyticsContext: context,
          fullAnalyticsContext: fullContext,
          history: thread.slice(0, -1), // prior turns only; question goes separately
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        summary?: string;
        error?: string;
      };
      if (!res.ok || !data.summary) {
        return { error: data.error ?? `AI Analyst request failed (HTTP ${res.status}).` };
      }
      return { answer: data.summary };
    } catch {
      return { error: "AI Analyst request failed. Check the network and try again." };
    }
  };

  const ask = async (q: string) => {
    const clean = q.trim();
    if (clean.length === 0 || loading) return;
    pendingRef.current = clean;
    setError(null);
    setLoading(true);
    const thread: ChatMessage[] = [...messages, { role: "user", content: clean }];
    setMessages(thread);
    const { answer, error: err } = await callInsights(clean, thread);
    if (err) setError(err);
    else setMessages((m) => [...m, { role: "assistant", content: answer as string }]);
    setLoading(false);
  };

  /** Asks the executive audit prompt, then exports the full-section PDF. */
  const generateFullReport = async () => {
    const clean = EXEC_AUDIT_PROMPT;
    if (loading) return;
    setError(null);
    setLoading(true);
    const thread: ChatMessage[] = [...messages, { role: "user", content: clean }];
    setMessages(thread);
    const { answer, error: err } = await callInsights(clean, thread);
    if (err) {
      setError(err);
    } else {
      downloadAnalystPdf(
        {
          title: "Full Executive Report - AI Analyst Audit",
          filters,
          orderCount: context.kpis.totalOrders,
          kpis: context.kpis,
          qa: [{ q: EXEC_AUDIT_PROMPT, a: answer as string }],
        },
        "amazon-in-executive-report.pdf"
      );
      setMessages((m) => [...m, { role: "assistant", content: answer as string }]);
    }
    setLoading(false);
  };

  const clearThread = () => {
    setMessages([]);
    setError(null);
    setQuestion("");
    pendingRef.current = null;
  };

  const exportQa = (q: string, a: string) => {
    downloadAnalystPdf(
      {
        title: "AI Business Analysis",
        filters,
        orderCount: context.kpis.totalOrders,
        kpis: context.kpis,
        qa: [{ q, a }],
      },
      "amazon-in-analysis.pdf"
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="presentation"
      onClick={onClose}
    >
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Ask AI Analyst"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col bg-card shadow-xl outline-none"
      >
        {/* Drawer header */}
        <div className="flex items-center justify-between border-b border-border-c px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <Bot size={18} className="text-orange" aria-hidden="true" />
            Ask AI Analyst
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={generateFullReport}
              disabled={loading}
              title="Generate Full Executive PDF Report"
              aria-label="Generate full executive PDF report"
              className="flex items-center gap-1.5 rounded-md border border-teal/40 bg-teal/10 px-2.5 py-1.5 text-xs font-bold text-teal transition-colors hover:bg-teal/20 disabled:opacity-50"
            >
              <FileDown size={14} aria-hidden="true" />
              PDF Report
            </button>
            <button
              type="button"
              onClick={clearThread}
              aria-label="Clear thread"
              title="New thread / clear"
              className="rounded-md p-1.5 text-muted transition-colors hover:bg-canvas hover:text-ink"
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Analyst"
              className="rounded-md p-1.5 text-muted transition-colors hover:bg-canvas hover:text-ink"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Live filtered context pill strip */}
        <div className="flex flex-wrap gap-1.5 border-b border-border-c bg-canvas px-5 py-3">
          {FILTER_PILLS.map((p) => {
            const value = filters[p.key];
            const active = value !== "All";
            return (
              <span
                key={p.key}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  active
                    ? "bg-teal text-white"
                    : "border border-border-c bg-card text-muted"
                }`}
              >
                {p.label}: {value}
              </span>
            );
          })}
          <span className="num rounded-full border border-orange/40 bg-orange/10 px-2.5 py-0.5 text-[11px] font-bold text-amber">
            {formatIndianNumber(context.kpis.totalOrders)} orders
          </span>
          <span className="num rounded-full border border-orange/40 bg-orange/10 px-2.5 py-0.5 text-[11px] font-bold text-amber">
            {formatINRCompact(context.kpis.totalSales)} revenue
          </span>
        </div>

        {/* Chat feed */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {messages.length === 0 && !loading && (
            <div className="mt-2">
              <p className="text-sm text-muted">
                The analyst reads the full filtered dataset summary — trend,
                every product, losses, channels, and states in this slice.
              </p>
              <p className="mt-3 text-xs font-bold uppercase tracking-wide text-muted">
                Preset questions
              </p>
              <div className="mt-2 flex flex-col gap-2">
                {PRESET_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => ask(q)}
                    disabled={loading}
                    className="rounded-md border border-border-c bg-canvas px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:border-teal hover:text-teal disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className="mb-3">
              {m.role === "user" ? (
                <p className="ml-auto max-w-[85%] rounded-md bg-squid-ink px-3 py-2 text-sm text-white">
                  {m.content}
                </p>
              ) : (
                <div className="rounded-md border-l-2 border-l-teal bg-canvas px-3 py-2 max-w-[95%]">
                  <RichText text={m.content} />
                  <button
                    type="button"
                    onClick={() =>
                      exportQa(
                        messages[i - 1]?.role === "user" ? messages[i - 1].content : "AI analysis",
                        m.content
                      )
                    }
                    className="mt-2 flex items-center gap-1 text-[11px] font-bold text-teal underline-offset-2 hover:underline"
                  >
                    <FileText size={11} aria-hidden="true" />
                    Download PDF
                  </button>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="rounded-md border-l-2 border-l-teal bg-canvas px-3 py-3" aria-live="polite">
              <div className="animate-pulse space-y-2">
                <div className="h-2.5 w-3/4 rounded bg-border-c" />
                <div className="h-2.5 w-5/6 rounded bg-border-c" />
                <div className="h-2.5 w-2/3 rounded bg-border-c" />
                <div className="h-2.5 w-1/2 rounded bg-border-c" />
              </div>
              <p className="mt-2 text-xs text-muted">Analyzing the filtered slice…</p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-2 rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
            >
              <p>{error}</p>
              {pendingRef.current && (
                <button
                  type="button"
                  onClick={() => ask(pendingRef.current as string)}
                  disabled={loading}
                  className="mt-1.5 flex items-center gap-1 font-bold underline-offset-2 hover:underline disabled:opacity-50"
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  Retry last question
                </button>
              )}
            </div>
          )}
        </div>

        {/* Input */}
        <form
          className="border-t border-border-c p-4"
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
            setQuestion("");
          }}
        >
          <label htmlFor="ai-analyst-input" className="sr-only">
            Ask the AI Analyst a question
          </label>
          <textarea
            id="ai-analyst-input"
            rows={2}
            value={question}
            maxLength={500}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(question);
                setQuestion("");
              }
            }}
            placeholder="Ask about this filtered slice…"
            className="w-full resize-none rounded-md border border-border-c bg-card px-3 py-2 text-sm text-ink focus:border-teal focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || question.trim().length === 0}
            className="mt-2 w-full rounded-md bg-orange px-3 py-2 text-sm font-bold text-ink transition-colors hover:bg-amber disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Thinking…" : "Ask AI Analyst"}
          </button>
        </form>
      </aside>
    </div>
  );
}
