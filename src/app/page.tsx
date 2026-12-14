import { Suspense } from "react";
import Link from "next/link";
import { USMap, type StateSummary } from "@/components/USMap";
import { UserGuide } from "@/components/UserGuide";
import { getExtracted, getMergedStats, getMonitor, getStates } from "@/lib/data";
import { ALL_STATES } from "@/lib/state-meta";
import { formatValue, pickHeadline } from "@/lib/format";

export default function Home() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-6 max-w-3xl">
        <h1 className="text-3xl sm:text-4xl font-semibold">Oversight for pretrial justice</h1>
        <p className="text-ink-2 mt-2 leading-relaxed">
          See how each state governs pretrial release and what its official reports show, then test how the law is
          being implemented: upload institutional records to find patterns, track changes between extracts, and
          investigate disparities, with AI-drafted findings grounded in the statistics.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <Link href="/investigations" className="rounded-md bg-accent text-white font-medium px-4 py-2 hover:bg-accent-ink">
            Start an investigation
          </Link>
          <Link href="/assistant" className="rounded-md border border-rule bg-surface px-4 py-2 hover:border-ink-3">
            Compare states
          </Link>
          <a href="#guide" className="rounded-md px-4 py-2 text-ink-2 hover:text-ink underline">
            How to use this site
          </a>
        </div>
      </div>
      <Suspense fallback={<div className="h-[560px] rounded-xl border border-rule bg-surface animate-pulse" />}>
        <MapWithData />
      </Suspense>
      <UserGuide />
    </div>
  );
}

async function MapWithData() {
  const [states, stats, monitor, extracted] = await Promise.all([
    getStates(),
    getMergedStats(),
    getMonitor(),
    getExtracted(),
  ]);
  const byCode = new Map(states.map((s) => [s.code, s]));
  const checks = Object.values(monitor);

  const summaries: StateSummary[] = ALL_STATES.map(({ code, name }) => {
    const law = byCode.get(code);
    const metrics = stats[code]?.metrics ?? [];
    const head = pickHeadline(metrics);
    const changes = checks
      .filter((c) => c.stateCode === code && c.lastChanged)
      .map((c) => c.lastChanged!)
      .sort()
      .reverse();
    return {
      code,
      name,
      framework: law?.framework ?? null,
      frameworkSummary: law?.frameworkSummary ?? null,
      metricCount: metrics.length,
      headline: head ? { label: head.label, value: formatValue(head), year: head.year } : null,
      sourceCount: law?.statsSources.length ?? 0,
      lastChanged: changes[0] ?? null,
      pendingReview: extracted.filter((e) => e.stateCode === code && e.status === "pending-review").length,
    };
  });

  return <USMap states={summaries} />;
}
