/**
 * Court-website monitor.
 *
 * For every official statistics source listed in data/states.json it:
 *   1. fetches the page (or document),
 *   2. fingerprints the list of linked reports (PDF/XLSX/CSV) and the page text,
 *   3. records anything new since the last check in data/monitor.json,
 *   4. optionally sends newly published PDF reports to Claude to extract pretrial
 *      figures, which land in data/extracted.json as "pending-review" until a person
 *      approves them. Unreviewed numbers are never mixed into the verified charts.
 *
 * Run it with `npm run monitor`, from the Monitor page, or on a timer
 * (MONITOR_INTERVAL_HOURS, see src/instrumentation.ts).
 */
import { createHash, randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import * as cheerio from "cheerio";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type {
  ExtractedReport,
  Metric,
  SourceCheck,
  StateLaw,
  StatsSource,
} from "./types";
import {
  AI_OFF_MESSAGE,
  FALLBACK_BETA,
  MODEL,
  aiAvailable,
  getClient,
} from "./claude";

const DATA_DIR = path.join(process.cwd(), "data");
const USER_AGENT = "PretrialAtlasMonitor/0.1 (public court statistics monitor)";
const DOC_LINK = /\.(pdf|xlsx?|csv)(\?|#|$)/i;
const MAX_PDF_BYTES = 25 * 1024 * 1024;

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(
      await fs.readFile(path.join(DATA_DIR, file), "utf8"),
    ) as T;
  } catch {
    return fallback;
  }
}
async function writeJson(file: string, value: unknown) {
  const target = path.join(DATA_DIR, file);
  await fs.writeFile(`${target}.tmp`, JSON.stringify(value, null, 2));
  await fs.rename(`${target}.tmp`, target);
}

const sha = (s: string | Buffer) =>
  createHash("sha256").update(s).digest("hex");

async function fetchWithTimeout(url: string, ms = 30_000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/pdf,*/*",
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkSource(
  stateCode: string,
  source: StatsSource,
  prev?: SourceCheck,
): Promise<SourceCheck> {
  const now = new Date().toISOString();
  const base: SourceCheck = {
    stateCode,
    url: source.url,
    name: source.name,
    lastChecked: now,
    lastChanged: prev?.lastChanged ?? null,
    status: "ok",
    documentLinks: prev?.documentLinks ?? [],
    newDocuments: [],
    contentHash: prev?.contentHash,
  };
  try {
    const res = await fetchWithTimeout(source.url);
    if (res.status === 403 || res.status === 429) {
      throw new Error(
        `Site blocks automated checks (HTTP ${res.status}); check this source manually`,
      );
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const type = res.headers.get("content-type") ?? "";

    let hash: string;
    let links: string[];
    if (type.includes("html")) {
      const html = await res.text();
      const $ = cheerio.load(html);
      $("script, style, noscript, svg").remove();
      const found = new Set<string>();
      $("a[href]").each((_, a) => {
        const href = $(a).attr("href");
        if (!href) return;
        try {
          const abs = new URL(href, res.url).toString();
          if (DOC_LINK.test(abs)) found.add(abs);
        } catch {
          /* ignore malformed links */
        }
      });
      links = [...found].sort();
      const text = $("main").text() || $("body").text();
      // Fingerprint the linked documents plus the visible text (minus whitespace noise).
      hash = sha(links.join("\n") + "\n" + text.replace(/\s+/g, " ").trim());
    } else {
      // The source itself is a document (PDF, spreadsheet, …).
      hash = sha(Buffer.from(await res.arrayBuffer()));
      links = [source.url];
    }

    const isFirst = !prev?.contentHash;
    const changed = !isFirst && hash !== prev.contentHash;
    const known = new Set(prev?.documentLinks ?? []);
    return {
      ...base,
      contentHash: hash,
      documentLinks: links,
      newDocuments: isFirst ? [] : links.filter((l) => !known.has(l)),
      status: isFirst ? "new" : changed ? "changed" : "ok",
      lastChanged: isFirst ? now : changed ? now : base.lastChanged,
    };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.name === "AbortError"
          ? "timed out"
          : err.message
        : String(err);
    return { ...base, status: "error", error: msg };
  }
}

// ---------- Claude extraction of figures from a newly published report ----------

const ExtractionSchema = z.object({
  containsPretrialData: z.boolean(),
  reportTitle: z.string(),
  summary: z.string(),
  metrics: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      unit: z.string(),
      year: z.number().int(),
      value: z.number(),
      asOf: z.string(),
      page: z.string(),
      quote: z.string(),
    }),
  ),
});

const EXTRACTION_PROMPT = `You are extracting statewide PRETRIAL statistics from an official court report for a legal data site.
Only report figures that are printed in the document. Never compute, estimate or infer a number.
For each figure give the page number and a short verbatim quote containing it.
Prefer these keys when they fit: pretrial_jail_population, pretrial_population_change_pct, defendants_processed,
detention_motions_filed, defendants_detained, released_nonmonetary_pct, monetary_bail_cases, fta_rate_pct,
new_criminal_activity_pct, release_rate_pct. Use another snake_case key for other clearly pretrial figures.
Percentages are plain numbers (92.3, not "92.3%"). "year" is the calendar or fiscal year the figure describes.
If the document has no statewide pretrial figures, set containsPretrialData to false and return an empty list.`;

export async function extractFromDocument(
  stateCode: string,
  documentUrl: string,
): Promise<ExtractedReport> {
  const res = await fetchWithTimeout(documentUrl, 60_000);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${documentUrl}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > MAX_PDF_BYTES)
    throw new Error("Document too large to extract");
  // Some court sites answer automated requests with a bot-check page instead of the file.
  if (buf.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw new Error(
      "Site did not return a PDF (likely a bot-check page); review this report manually",
    );
  }

  const response = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    output_config: {
      effort: "high",
      format: betaZodOutputFormat(ExtractionSchema),
    },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "document",
            source: {
              type: "base64",
              media_type: "application/pdf",
              data: buf.toString("base64"),
            },
          },
          {
            type: "text",
            text: `${EXTRACTION_PROMPT}\n\nState: ${stateCode}\nSource URL: ${documentUrl}`,
          },
        ],
      },
    ],
  });
  const parsed = response.parsed_output;
  const metrics: Metric[] = (parsed?.metrics ?? []).map((m) => ({
    key: m.key,
    label: m.label,
    unit: m.unit,
    year: m.year,
    value: m.value,
    asOf: m.asOf,
    source: {
      title: parsed?.reportTitle ?? documentUrl,
      url: documentUrl,
      page: m.page,
    },
    notes: `Auto-extracted. Quote: "${m.quote}"`,
  }));
  return {
    id: randomUUID(),
    stateCode,
    documentUrl,
    detectedAt: new Date().toISOString(),
    status:
      parsed?.containsPretrialData && metrics.length
        ? "pending-review"
        : "no-data",
    reportTitle: parsed?.reportTitle,
    summary: parsed?.summary,
    metrics,
  };
}

// ---------- Orchestration ----------

export interface MonitorRunResult {
  checked: number;
  changed: string[];
  errors: string[];
  newDocuments: { state: string; url: string }[];
  extracted: number;
}

let running: Promise<MonitorRunResult> | null = null;

/** Runs one pass over every source. Concurrent calls share the same run. */
export function runMonitor(
  opts: {
    states?: string[];
    extract?: boolean;
    log?: (s: string) => void;
  } = {},
) {
  running ??= doRun(opts).finally(() => {
    running = null;
  });
  return running;
}

async function doRun({
  states: only,
  extract = true,
  log = () => {},
}: {
  states?: string[];
  extract?: boolean;
  log?: (s: string) => void;
}): Promise<MonitorRunResult> {
  const states = await readJson<StateLaw[]>("states.json", []);
  const monitor = await readJson<Record<string, SourceCheck>>(
    "monitor.json",
    {},
  );
  const jobs = states
    .filter((s) => !only || only.includes(s.code))
    .flatMap((s) =>
      s.statsSources
        .filter((src) => src.url)
        .map((src) => ({ state: s.code, src })),
    );

  const result: MonitorRunResult = {
    checked: 0,
    changed: [],
    errors: [],
    newDocuments: [],
    extracted: 0,
  };
  const queue = [...jobs];
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const check = await checkSource(job.state, job.src, monitor[job.src.url]);
      monitor[job.src.url] = check;
      result.checked++;
      if (check.status === "changed")
        result.changed.push(`${job.state}: ${job.src.name}`);
      if (check.status === "error")
        result.errors.push(`${job.state}: ${job.src.name} (${check.error})`);
      for (const url of check.newDocuments)
        result.newDocuments.push({ state: job.state, url });
      log(
        `[${check.status.padEnd(7)}] ${job.state} ${job.src.name}${check.error ? ` — ${check.error}` : ""}`,
      );
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  await writeJson("monitor.json", monitor);

  const pdfs = result.newDocuments.filter((d) => /\.pdf(\?|#|$)/i.test(d.url));
  if (pdfs.length) {
    const useAi = extract && aiAvailable();
    const extracted = await readJson<ExtractedReport[]>("extracted.json", []);
    const seen = new Set(extracted.map((e) => e.documentUrl));
    // Without AI, every new report goes straight to the manual-entry list.
    const manualEntry = (
      doc: { state: string; url: string },
      summary: string,
    ): ExtractedReport => ({
      id: randomUUID(),
      stateCode: doc.state,
      documentUrl: doc.url,
      detectedAt: new Date().toISOString(),
      status: "failed",
      summary,
      metrics: [],
    });
    const fresh = pdfs.filter((d) => !seen.has(d.url));
    for (const [i, doc] of fresh.entries()) {
      if (!useAi || i >= 10) {
        extracted.push(
          manualEntry(
            doc,
            useAi
              ? "Not read automatically (too many new reports in one run)."
              : extract
                ? AI_OFF_MESSAGE
                : "Automatic reading is switched off (MONITOR_EXTRACT=false).",
          ),
        );
        continue;
      }
      try {
        log(`Extracting figures from ${doc.url}`);
        extracted.push(await extractFromDocument(doc.state, doc.url));
        result.extracted++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        log(`Extraction failed for ${doc.url}: ${msg}`);
        // Keep a record so the new report still shows up for manual review.
        extracted.push(manualEntry(doc, msg));
      }
    }
    await writeJson("extracted.json", extracted);
  }
  return result;
}
