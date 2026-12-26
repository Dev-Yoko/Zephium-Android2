import { createServerFn } from "@tanstack/react-start";

type Effort = "low" | "medium" | "high";

type AskResult = { ok: true; text: string } | { ok: false; error: string };

export type WorkPlan = {
  title: string;
  summary: string;
  helpers: { name: string; action: string; pages: { title: string; host: string; snippet: string }[] }[];
  columns: string[];
  rows: string[][];
  tasks: string[];
  sources: { title: string; host: string }[];
  approval: { action: string; detail: string } | null;
};

type WorkResult = { ok: true; plan: WorkPlan } | { ok: false; error: string };

let spent = 0;
let windowStart = Date.now();

function allowCall(): boolean {
  const now = Date.now();
  if (now - windowStart > 60 * 60_000) {
    spent = 0;
    windowStart = now;
  }
  if (spent >= 20) return false;
  spent += 1;
  return true;
}

function tokensFor(effort: Effort): number {
  if (effort === "low") return 280;
  if (effort === "high") return 700;
  return 460;
}

async function chat(prompt: string, effort: Effort, max: number): Promise<string> {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) throw new Error("AI is not available in this environment.");
  if (!allowCall()) throw new Error("Ask has been used a lot this hour. Try again later.");
  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(25_000),
    body: JSON.stringify({
      model: "grok-4.5",
      temperature: effort === "high" ? 0.4 : 0.3,
      max_tokens: max,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`Grok returned ${res.status}.`);
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = body.choices?.[0]?.message?.content?.trim() || "";
  if (!text) throw new Error("Grok returned an empty answer.");
  return text;
}

function asString(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function asPlan(raw: unknown): WorkPlan {
  const obj = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const helpersIn = Array.isArray(obj.helpers) ? obj.helpers : [];
  const helpers = helpersIn.slice(0, 3).map((item, index) => {
    const h = typeof item === "object" && item !== null ? (item as Record<string, unknown>) : {};
    const pagesIn = Array.isArray(h.pages) ? h.pages : [];
    const pages = pagesIn.slice(0, 3).map((page) => {
      const p = typeof page === "object" && page !== null ? (page as Record<string, unknown>) : {};
      return {
        title: asString(p.title, 80) || "Page",
        host: asString(p.host, 60) || "web",
        snippet: asString(p.snippet, 160) || "Reading.",
      };
    });
    return {
      name: asString(h.name, 40) || `Helper ${index + 1}`,
      action: asString(h.action, 24) || "reading",
      pages: pages.length ? pages : [{ title: "Notes", host: "Zephium", snippet: "Nothing useful on the first look." }],
    };
  });
  const columns = Array.isArray(obj.columns) ? obj.columns.map((c) => asString(c, 32)).filter(Boolean).slice(0, 4) : [];
  const rows = Array.isArray(obj.rows)
    ? obj.rows.slice(0, 6).map((row) => (Array.isArray(row) ? row.map((cell) => asString(cell, 80)).slice(0, 4) : []))
    : [];
  const tasks = Array.isArray(obj.tasks) ? obj.tasks.map((t) => asString(t, 100)).filter(Boolean).slice(0, 6) : [];
  const sources = Array.isArray(obj.sources)
    ? obj.sources.slice(0, 6).map((source) => {
        const s = typeof source === "object" && source !== null ? (source as Record<string, unknown>) : {};
        return { title: asString(s.title, 80) || "Source", host: asString(s.host, 60) || "web" };
      })
    : [];
  let approval: WorkPlan["approval"] = null;
  if (typeof obj.approval === "object" && obj.approval !== null) {
    const a = obj.approval as Record<string, unknown>;
    const action = asString(a.action, 80);
    const detail = asString(a.detail, 180);
    if (action) approval = { action, detail };
  }
  return {
    title: asString(obj.title, 80) || "Work",
    summary: asString(obj.summary, 700) || "Nothing solid came back.",
    helpers: helpers.length
      ? helpers
      : [{ name: "Reader", action: "reading", pages: [{ title: "Page", host: "web", snippet: "Looking." }] }],
    columns,
    rows: rows.filter((row) => row.length > 0),
    tasks,
    sources,
    approval,
  };
}

export const askZephium = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (typeof data !== "object" || data === null) throw new Error("Missing question.");
    const bag = data as Record<string, unknown>;
    const question = asString(bag.question, 500);
    if (!question) throw new Error("Ask something first.");
    const effort: Effort = bag.effort === "low" || bag.effort === "high" ? bag.effort : "medium";
    return {
      question,
      title: asString(bag.title, 160),
      page: asString(bag.page, 3500),
      effort,
    };
  })
  .handler(async ({ data }): Promise<AskResult> => {
    try {
      const pace =
        data.effort === "low" ? "Answer in under 70 words." : data.effort === "high" ? "Think it through, but stay under 160 words." : "Answer in under 120 words.";
      const text = await chat(
        `You are Ask Zephium, a quiet assistant inside a phone browser. ${pace} Plain sentences. No markdown headings, no bullet icons. If the page does not say it, say you cannot see it. Do not invent prices, quotes, or citations.\nPage title: ${data.title || "New tab"}\nPage text:\n${data.page || "(no page text)"}\nQuestion: ${data.question}`,
        data.effort,
        tokensFor(data.effort),
      );
      return { ok: true, text: text.slice(0, 1200) };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Ask failed." };
    }
  });

export const planWork = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (typeof data !== "object" || data === null) throw new Error("Missing work.");
    const bag = data as Record<string, unknown>;
    const prompt = asString(bag.prompt, 600);
    if (!prompt) throw new Error("Describe the outcome.");
    const effort: Effort = bag.effort === "low" || bag.effort === "high" ? bag.effort : "medium";
    return {
      prompt,
      skill: asString(bag.skill, 200),
      page: asString(bag.page, 1500),
      effort,
    };
  })
  .handler(async ({ data }): Promise<WorkResult> => {
    try {
      const raw = await chat(
        `You are Zephium Work on Android. Helpers browse in the open. Reply with ONLY a JSON object, no markdown fence, using this shape:
{"title":"","summary":"","helpers":[{"name":"","action":"searching","pages":[{"title":"","host":"","snippet":""}]}],"columns":[""],"rows":[["",""]],"tasks":[""],"sources":[{"title":"","host":""}],"approval":null}
Rules: 2 helpers, 2 pages each. action is one of searching, reading, checking, comparing, writing. Snippets under 140 characters. Summary is 2 or 3 sentences. Do not invent exact prices, laws, or quotes. If you are unsure, say so in the summary. If the user asks to send, post, pay, delete, or merge, set approval to {"action":"...","detail":"..."} and do not claim it happened. Otherwise approval is null.
Skill hint: ${data.skill || "none"}
Open page: ${data.page || "none"}
Outcome: ${data.prompt}`,
        data.effort,
        data.effort === "low" ? 520 : 860,
      );
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      if (start < 0 || end < start) throw new Error("Work did not return a plan.");
      const plan = asPlan(JSON.parse(raw.slice(start, end + 1)) as unknown);
      return { ok: true, plan };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Work failed." };
    }
  });
