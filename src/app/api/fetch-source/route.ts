/**
 * Fetches a public web page or document for the source summarizer. HTML is reduced to its text
 * here; PDFs and Word files are passed back as-is and read in the browser. Nothing is stored.
 */
import * as cheerio from "cheerio";
import { lookup } from "dns/promises";
import { isIP } from "net";

const MAX_BYTES = 25 * 1024 * 1024;

/** Refuse loopback, private and link-local addresses so this can't be used to reach internal machines. */
function isPrivate(ip: string) {
  if (ip.includes(":")) return /^(::1|fc|fd|fe80|::ffff:(127|10|192\.168|169\.254))/i.test(ip) || ip === "::";
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

async function checkHost(u: URL): Promise<string | null> {
  try {
    const host = u.hostname.replace(/^\[|\]$/g, "");
    const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((r) => r.address);
    return !ips.length || ips.some(isPrivate) ? "That address isn't a public website." : null;
  } catch {
    return "That website couldn't be found.";
  }
}

export async function POST(req: Request) {
  const { url } = (await req.json().catch(() => ({}))) as { url?: string };
  let target: URL;
  try {
    target = new URL(String(url ?? "").trim());
    if (!/^https?:$/.test(target.protocol)) throw new Error();
  } catch {
    return Response.json({ error: "Enter a full web address starting with http:// or https://." }, { status: 400 });
  }
  const blocked = await checkHost(target);
  if (blocked) return Response.json({ error: blocked }, { status: 400 });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30_000);
  try {
    // Follow redirects by hand so every hop is checked.
    let res: Response;
    let current = target;
    for (let hop = 0; ; hop++) {
      res = await fetch(current, {
        signal: ctrl.signal,
        redirect: "manual",
        headers: { "User-Agent": "PretrialAtlas/0.1 (source summarizer)", Accept: "text/html,application/pdf,*/*" },
      });
      const next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (!next) break;
      if (hop >= 5) return Response.json({ error: "Too many redirects." }, { status: 502 });
      current = new URL(next, current);
      const bad = /^https?:$/.test(current.protocol) ? await checkHost(current) : "Unsupported redirect.";
      if (bad) return Response.json({ error: bad }, { status: 400 });
    }
    if (res.status === 403 || res.status === 429)
      return Response.json({ error: `The site blocks automated access (HTTP ${res.status}). Download the file yourself and upload it instead.` }, { status: 502 });
    if (!res.ok) return Response.json({ error: `The site returned HTTP ${res.status}.` }, { status: 502 });
    const size = Number(res.headers.get("content-length") ?? 0);
    if (size > MAX_BYTES) return Response.json({ error: "The file is larger than 25 MB." }, { status: 413 });
    const type = res.headers.get("content-type") ?? "";

    if (type.includes("html")) {
      const $ = cheerio.load(await res.text());
      $("script, style, noscript, svg, nav, header, footer, form").remove();
      const title = $("meta[property='og:title']").attr("content") || $("title").text().trim() || target.hostname;
      const root = $("main").length ? $("main") : $("article").length ? $("article") : $("body");
      const lines: string[] = [];
      root.find("h1,h2,h3,h4,p,li,td,th,blockquote,figcaption").each((_, el) => {
        const t = $(el).text().replace(/\s+/g, " ").trim();
        if (t) lines.push(/[.!?:]$/.test(t) ? t : `${t}.`);
      });
      return Response.json({ kind: "text", title: title.slice(0, 200), text: lines.join("\n"), finalUrl: current.toString() });
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_BYTES) return Response.json({ error: "The file is larger than 25 MB." }, { status: 413 });
    return new Response(buf, {
      headers: { "Content-Type": type || "application/octet-stream", "X-Final-Url": current.toString() },
    });
  } catch (e) {
    const msg = e instanceof Error && e.name === "AbortError" ? "The site took too long to respond." : "The page couldn't be loaded.";
    return Response.json({ error: msg }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
