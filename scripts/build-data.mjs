// Merges the researched source files in research/ into the app's data/ folder.
// Keeps data/monitor.json and data/extracted.json untouched.
import fs from "fs";
import path from "path";

const root = path.resolve(import.meta.dirname, "..");
const research = path.join(root, "research");
const out = path.join(root, "data");
fs.mkdirSync(out, { recursive: true });

const states = [];
for (const f of fs.readdirSync(research).filter((f) => /^states-.*\.json$/.test(f)).sort()) {
  const arr = JSON.parse(fs.readFileSync(path.join(research, f), "utf8"));
  states.push(...arr);
}
const seen = new Set();
const deduped = states
  .filter((s) => (seen.has(s.code) ? false : seen.add(s.code)))
  .map((s) => ({ statutes: [], courtRules: [], recentReforms: [], statsSources: [], ...s }))
  .sort((a, b) => a.code.localeCompare(b.code));
fs.writeFileSync(path.join(out, "states.json"), JSON.stringify(deduped, null, 2));

const statsFile = path.join(research, "stats.json");
const stats = fs.existsSync(statsFile) ? JSON.parse(fs.readFileSync(statsFile, "utf8")) : {};
// Per-state research files (research/stats/XX.json) add metrics and reform dates.
const reforms = JSON.parse(fs.readFileSync(path.join(research, "reforms.json"), "utf8"));
const perStateDir = path.join(research, "stats");
const added = [];
for (const f of fs.existsSync(perStateDir) ? fs.readdirSync(perStateDir).filter((f) => f.endsWith(".json")).sort() : []) {
  const file = JSON.parse(fs.readFileSync(path.join(perStateDir, f), "utf8"));
  const code = file.code ?? path.basename(f, ".json");
  const entry = (stats[code] ??= { metrics: [] });
  entry.sourceIndexUrl ??= file.sourceIndexUrl;
  if (file.notes && !entry.notes?.includes(file.notes)) entry.notes = entry.notes ? `${entry.notes} ${file.notes}` : file.notes;
  let n = 0;
  for (const m of file.metrics ?? []) {
    if (typeof m.value !== "number" || !m.source?.url) continue;
    if (entry.metrics.some((x) => x.key === m.key && x.year === m.year && x.label === m.label)) continue;
    entry.metrics.push(m);
    n++;
  }
  for (const r of file.reforms ?? []) reforms.push({ state: code, ...r });
  added.push(`${code} +${n}`);
}
const reformEvents = reforms
  .map((r) => ({
    ...r,
    year: Number(r.date.slice(0, 4)),
    // Researchers use YYYY-01-01 and say "exact date unconfirmed" when only the year is known.
    exactDate: !/unconfirmed/i.test(r.description ?? ""),
    major: !!r.major,
  }))
  .sort((a, b) => a.state.localeCompare(b.state) || a.date.localeCompare(b.date));
fs.writeFileSync(path.join(out, "reforms.json"), JSON.stringify(reformEvents, null, 2));
if (added.length) console.log(`research/stats: ${added.join(", ")} · reforms.json: ${reformEvents.length} events`);

for (const s of Object.values(stats)) s.metrics?.sort((a, b) => a.key.localeCompare(b.key) || a.year - b.year);
fs.writeFileSync(path.join(out, "stats.json"), JSON.stringify(stats, null, 2));

for (const f of ["monitor.json", "extracted.json"]) {
  const p = path.join(out, f);
  if (!fs.existsSync(p)) fs.writeFileSync(p, f === "monitor.json" ? "{}" : "[]");
}
console.log(`states.json: ${deduped.length} states · stats.json: ${Object.keys(stats).length} states with figures`);
