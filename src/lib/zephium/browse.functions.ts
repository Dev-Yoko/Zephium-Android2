import { createServerFn } from "@tanstack/react-start";
import type { SearchHit } from "@/lib/zephium/model";

export type RemotePage = {
  ok: true;
  kind: "page" | "search";
  url: string;
  title: string;
  host: string;
  paragraphs: string[];
  links: { title: string; url: string }[];
  results: SearchHit[];
  blocked: number;
};

export type RemoteFail = { ok: false; error: string };

function assertPublic(url: URL) {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Only web pages can be opened.");
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal" ||
    host === "0.0.0.0"
  ) {
    throw new Error("That address stays on a private network.");
  }
  const ip = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ip) {
    const a = Number(ip[1]);
    const b = Number(ip[2]);
    const bad =
      a === 10 ||
      a === 127 ||
      a === 0 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127);
    if (bad) throw new Error("That address stays on a private network.");
  }
  if (host.includes(":") && (host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80"))) {
    throw new Error("That address stays on a private network.");
  }
}

function decode(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return code > 31 && code < 65535 ? String.fromCharCode(code) : "";
    });
}

function textify(chunk: string): string {
  return decode(chunk.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
}

async function grab(url: string, depth = 0): Promise<{ finalUrl: string; body: string; kind: string }> {
  const target = new URL(url);
  assertPublic(target);
  const res = await fetch(target, {
    redirect: "manual",
    headers: {
      Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
      "User-Agent": "ZephiumAndroidReader/0.1",
    },
    signal: AbortSignal.timeout(8000),
  });
  if (res.status >= 300 && res.status < 400) {
    if (depth > 2) throw new Error("Too many redirects.");
    const loc = res.headers.get("location");
    if (!loc) throw new Error("The page redirected nowhere.");
    return grab(new URL(loc, target).toString(), depth + 1);
  }
  if (!res.ok) throw new Error(`The page returned ${res.status}.`);
  const kind = res.headers.get("content-type") || "";
  const body = (await res.text()).slice(0, 350_000);
  return { finalUrl: target.toString(), body, kind };
}

function readHtml(html: string, pageUrl: string) {
  const blocked = (html.match(/<(iframe|ins)\b|adsbygoogle|advertisement|sponsored-content/gi) || []).length;
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, " ");
  const title = textify(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(cleaned)?.[1] || "") || hostOf(pageUrl);
  const paragraphs: string[] = [];
  const pRe = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let match: RegExpExecArray | null;
  while ((match = pRe.exec(cleaned)) && paragraphs.length < 8) {
    const text = textify(match[1] || "");
    if (text.length > 50) paragraphs.push(text.slice(0, 460));
  }
  if (paragraphs.length === 0) {
    const rough = textify(cleaned.replace(/<head[\s\S]*?<\/head>/i, " "));
    if (rough.length > 80) paragraphs.push(rough.slice(0, 460));
  }
  const links: { title: string; url: string }[] = [];
  const aRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  while ((match = aRe.exec(cleaned)) && links.length < 6) {
    const href = match[1] || "";
    if (!/^https?:/i.test(href)) continue;
    const label = textify(match[2] || "");
    if (label.length < 3 || label.length > 90) continue;
    try {
      assertPublic(new URL(href));
    } catch {
      continue;
    }
    links.push({ title: label, url: href });
  }
  return { title: title.slice(0, 140), paragraphs, links, blocked };
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

async function wikipedia(url: URL): Promise<RemotePage> {
  const parts = url.pathname.split("/").filter(Boolean);
  const title = decodeURIComponent(parts[parts.length - 1] || "Wikipedia");
  const api = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  const res = await fetch(api, { signal: AbortSignal.timeout(8000), headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("Wikipedia did not answer.");
  const data = (await res.json()) as { title?: string; extract?: string; description?: string; content_urls?: { desktop?: { page?: string } } };
  const extract = data.extract || data.description || "No summary on this page.";
  const chunks = extract.split(/(?<=\.)\s+/).reduce<string[]>((acc, sentence) => {
    const last = acc[acc.length - 1];
    if (!last || last.length > 280) acc.push(sentence);
    else acc[acc.length - 1] = `${last} ${sentence}`;
    return acc;
  }, []);
  return {
    ok: true,
    kind: "page",
    url: data.content_urls?.desktop?.page || url.toString(),
    title: data.title || title,
    host: "wikipedia.org",
    paragraphs: chunks.slice(0, 6).map((p) => p.slice(0, 460)),
    links: [],
    results: [],
    blocked: 1,
  };
}

async function hackerNews(): Promise<RemotePage> {
  const ids = (await (await fetch("https://hacker-news.firebaseio.com/v0/topstories.json", { signal: AbortSignal.timeout(8000) })).json()) as number[];
  const top = ids.slice(0, 6);
  const items = await Promise.all(
    top.map(async (id) => {
      const item = (await (await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, { signal: AbortSignal.timeout(8000) })).json()) as {
        title?: string;
        url?: string;
        by?: string;
        score?: number;
      };
      return {
        title: item.title || "Story",
        url: item.url || `https://news.ycombinator.com/item?id=${id}`,
        score: item.score,
        by: item.by,
      };
    }),
  );
  const results: SearchHit[] = items
    .filter((item) => item.title)
    .map((item) => ({
      title: item.title || "Story",
      url: item.url,
      snippet: `${item.score ?? 0} points · ${item.by ?? "someone"}`,
    }));
  return {
    ok: true,
    kind: "page",
    url: "https://news.ycombinator.com",
    title: "Hacker News",
    host: "news.ycombinator.com",
    paragraphs: ["Six stories from the front page, read without the chrome. Ask can pick which ones are worth a tab."],
    links: results.map((r) => ({ title: r.title, url: r.url })),
    results,
    blocked: 3,
  };
}

async function search(query: string): Promise<RemotePage> {
  const endpoint = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=6&namespace=0&format=json`;
  const res = await fetch(endpoint, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error("Search is not answering.");
  const data = (await res.json()) as [string, string[], string[], string[]];
  const titles = data[1] || [];
  const snippets = data[2] || [];
  const urls = data[3] || [];
  const results: SearchHit[] = titles.map((title, i) => ({
    title,
    url: urls[i] || `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
    snippet: snippets[i] || "Wikipedia",
  }));
  return {
    ok: true,
    kind: "search",
    url: `zephium://search?q=${encodeURIComponent(query)}`,
    title: query,
    host: "Search",
    paragraphs: results.length ? [] : ["Nothing came back. Try a fuller name, or a site address."],
    links: [],
    results,
    blocked: 0,
  };
}

export const openRemote = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (typeof data !== "object" || data === null || !("query" in data) || typeof data.query !== "string") {
      throw new Error("Say what to open.");
    }
    const query = data.query.trim().slice(0, 300);
    if (!query) throw new Error("Say what to open.");
    return { query };
  })
  .handler(async ({ data }): Promise<RemotePage | RemoteFail> => {
    try {
      const bang = data.query.match(/^!(\w+)\s+(.+)$/);
      const q = bang ? bang[2]!.trim() : data.query;
      if (bang?.[1] === "w" || bang?.[1] === "wiki") {
        return await wikipedia(new URL(`https://en.wikipedia.org/wiki/${encodeURIComponent(q.replace(/\s+/g, "_"))}`));
      }
      if (/^https?:\/\//i.test(q) || /^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(q)) {
        const raw = /^https?:\/\//i.test(q) ? q : `https://${q}`;
        const url = new URL(raw);
        assertPublic(url);
        if (url.hostname.endsWith("wikipedia.org") && url.pathname.startsWith("/wiki/")) {
          return await wikipedia(url);
        }
        if (url.hostname.replace(/^www\./, "") === "news.ycombinator.com" && (url.pathname === "/" || url.pathname === "/news")) {
          return await hackerNews();
        }
        const loaded = await grab(url.toString());
        if (loaded.kind.includes("json")) {
          return {
            ok: true,
            kind: "page",
            url: loaded.finalUrl,
            title: hostOf(loaded.finalUrl),
            host: hostOf(loaded.finalUrl),
            paragraphs: [loaded.body.slice(0, 700)],
            links: [],
            results: [],
            blocked: 0,
          };
        }
        const read = readHtml(loaded.body, loaded.finalUrl);
        return {
          ok: true,
          kind: "page",
          url: loaded.finalUrl,
          title: read.title,
          host: hostOf(loaded.finalUrl),
          paragraphs: read.paragraphs,
          links: read.links,
          results: [],
          blocked: read.blocked,
        };
      }
      return await search(q);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not open that.";
      return { ok: false, error: message };
    }
  });
