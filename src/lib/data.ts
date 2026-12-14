import "server-only";
import { promises as fs } from "fs";
import path from "path";
import type { ExtractedReport, SourceCheck, StateLaw, StateStats } from "./types";
import { mergeReforms, type ReformEvent } from "./reforms";

export const DATA_DIR = path.join(process.cwd(), "data");

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(path.join(DATA_DIR, file), "utf8")) as T;
  } catch {
    return fallback;
  }
}

export async function writeJson(file: string, value: unknown) {
  const target = path.join(DATA_DIR, file);
  const tmp = `${target}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2));
  await fs.rename(tmp, target);
}

export const getStates = () => readJson<StateLaw[]>("states.json", []);
export const getStats = () => readJson<Record<string, StateStats>>("stats.json", {});
export const getMonitor = () => readJson<Record<string, SourceCheck>>("monitor.json", {});
export const getExtracted = () => readJson<ExtractedReport[]>("extracted.json", []);

/** Every state's reform timeline: researched effective dates plus the year-only entries on the law pages. */
export async function getReforms(): Promise<ReformEvent[]> {
  const [states, detailed] = await Promise.all([getStates(), readJson<ReformEvent[]>("reforms.json", [])]);
  return mergeReforms(states, detailed);
}

export async function getState(code: string) {
  const states = await getStates();
  return states.find((s) => s.code === code.toUpperCase()) ?? null;
}

/**
 * Verified metrics plus approved auto-extracted ones, for charts and the assistant.
 * Pending extractions are never mixed in.
 */
export async function getMergedStats(): Promise<Record<string, StateStats>> {
  const [stats, extracted] = await Promise.all([getStats(), getExtracted()]);
  const merged: Record<string, StateStats> = structuredClone(stats);
  for (const report of extracted) {
    if (report.status !== "approved") continue;
    const entry = (merged[report.stateCode] ??= { metrics: [] });
    for (const m of report.metrics) {
      const dup = entry.metrics.some((x) => x.key === m.key && x.year === m.year);
      if (!dup) entry.metrics.push(m);
    }
  }
  return merged;
}

/** Compact JSON of everything the site knows, used as the assistant's context. */
export async function getKnowledgeBase() {
  const [states, stats, monitor, reforms] = await Promise.all([getStates(), getMergedStats(), getMonitor(), getReforms()]);
  return JSON.stringify({
    states: [...states].sort((a, b) => a.code.localeCompare(b.code)),
    reformTimeline: reforms,
    statistics: Object.fromEntries(Object.entries(stats).sort(([a], [b]) => a.localeCompare(b))),
    sourceLastChecked: Object.fromEntries(
      Object.values(monitor)
        .sort((a, b) => a.url.localeCompare(b.url))
        .map((c) => [c.url, { state: c.stateCode, lastChanged: c.lastChanged }]),
    ),
  });
}
