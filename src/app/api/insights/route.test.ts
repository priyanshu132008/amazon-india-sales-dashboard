import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { POST } from "@/app/api/insights/route";
import salesData from "@/data/salesData.json";
import { DEFAULT_FILTERS } from "@/lib/analytics";
import { buildAnalyticsContext } from "@/lib/analyticsContext";
import type { OrderRecord } from "@/types/sales";

const orders = salesData as OrderRecord[];
const context = buildAnalyticsContext(orders, DEFAULT_FILTERS);
const validBody = {
  question: "Where are we leaking margin?",
  filters: DEFAULT_FILTERS,
  analyticsContext: context,
  history: [],
};

const makeRequest = (body: unknown, raw = false) =>
  new Request("http://localhost/api/insights", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: raw ? (body as string) : JSON.stringify(body),
  });

const ENV_KEYS = ["NVIDIA_API_KEY", "NVIDIA_BASE_URL", "NVIDIA_MODEL"] as const;

describe("/api/insights POST", () => {
  let savedEnv: Record<string, string | undefined>;

  beforeEach(() => {
    savedEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
    process.env.NVIDIA_API_KEY = "test-key";
    process.env.NVIDIA_BASE_URL = "https://llm.test/v1";
    process.env.NVIDIA_MODEL = "test-model";
  });

  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    vi.unstubAllGlobals();
  });

  it("returns 503 when the API key is missing", async () => {
    delete process.env.NVIDIA_API_KEY;
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(503);
  });

  it("returns 400 for invalid JSON body", async () => {
    const res = await POST(makeRequest("{not json", true));
    expect(res.status).toBe(400);
  });

  it("returns 400 for missing, empty, or oversized questions", async () => {
    for (const q of [undefined, "", "   ", "x".repeat(501)]) {
      const res = await POST(makeRequest({ ...validBody, question: q }));
      expect(res.status).toBe(400);
    }
  });

  it("returns 400 for malformed filters or context", async () => {
    const f = await POST(makeRequest({ ...validBody, filters: { year: "2028" } }));
    expect(f.status).toBe(400);
    const c = await POST(makeRequest({ ...validBody, analyticsContext: null }));
    expect(c.status).toBe(400);
  });

  it("returns 200 and sends the NVIDIA NIM payload with thinking disabled", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ choices: [{ message: { content: "**Margin is healthy.** - bullet one" } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(200);
    const data = (await res.json()) as { summary: string };
    expect(data.summary).toContain("Margin is healthy");

    const call = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(call[0]).toBe("https://llm.test/v1/chat/completions");
    const payload = JSON.parse(call[1].body as string) as {
      model: string;
      temperature: number;
      top_p: number;
      max_tokens: number;
      stream: boolean;
      chat_template_kwargs: { enable_thinking: boolean };
      messages: { role: string; content: string }[];
    };
    expect(payload.model).toBe("test-model");
    expect(payload.temperature).toBe(0.2);
    expect(payload.top_p).toBe(0.7);
    expect(payload.max_tokens).toBe(1024);
    expect(payload.stream).toBe(false);
    expect(payload.chat_template_kwargs.enable_thinking).toBe(false);
    expect(payload.messages[0].role).toBe("system");
    expect(payload.messages.at(-1)?.content).toContain("Where are we leaking margin?");
    // Full telemetry passes; raw rows never do.
    expect(call[1].body as string).toContain("worstReturnProducts");
    expect(call[1].body as string).not.toContain("Order_ID");
  });

  it("defaults the model to nvidia/nemotron-3.5-super-vl-120b-a12b when NVIDIA_MODEL is unset", async () => {
    delete process.env.NVIDIA_MODEL;
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);
    await POST(makeRequest(validBody));
    const payload = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(payload.model).toBe("nvidia/nemotron-3.5-super-vl-120b-a12b");
  });

  it("falls back to reasoning_content when content is empty and no thinking tags exist", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "", reasoning_content: "The answer is 21.29% margin." } }] }),
          { status: 200 }
        )
      )
    );
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(200);
    const data = (await res.json()) as { summary: string };
    expect(data.summary).toContain("21.29%");
  });

  it("strips rophe blocks and keeps the real content", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ choices: [{ message: { content: "</think>Delhi leads state sales at Rs 2.5 Cr." } }] }),
          { status: 200 }
        )
      )
    );
    const res = await POST(makeRequest(validBody));
    const data = (await res.json()) as { summary: string };
    expect(data.summary).not.toContain("</think>");
    expect(data.summary).toContain("Delhi leads state sales");
  });

  it("drops malformed history entries and keeps valid turns", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);
    await POST(
      makeRequest({
        ...validBody,
        history: [
          { role: "user", content: "first question" },
          { role: "alien", content: "ignored" },
          { content: "no role" },
          { role: "assistant", content: "  " },
          { role: "assistant", content: "first answer" },
        ],
      })
    );
    const payload = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(payload.messages).toHaveLength(4); // system + 2 real turns + current
    expect(payload.messages[1].content).toBe("first question");
    expect(payload.messages[2].content).toBe("first answer");
  });

  it("returns 502 when upstream fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("kaboom", { status: 500 }))
    );
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(502);
  });

  it("returns 502 when the model returns no usable content", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ choices: [{ message: { content: "", reasoning_content: "" } }] }), {
          status: 200,
        })
      )
    );
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(502);
  });
});
