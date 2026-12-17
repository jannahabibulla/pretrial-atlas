import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import Link from "next/link";
import { getExtracted, getMonitor, getStates } from "@/lib/data";
import { MonitorBadge } from "@/components/MonitorBadge";
import { ReviewButtons, RunMonitorButton } from "@/components/MonitorControls";
import { formatValue } from "@/lib/format";
import { DemoNotice } from "@/components/DemoNotice";
import { DEMO_MODE } from "@/lib/demo";

export default function MonitorPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <PageHeader icon="radar" eyebrow="Keeping data current" title="Source monitor" action={DEMO_MODE ? undefined : <RunMonitorButton />}>
            Every official court statistics page is fetched on a schedule and fingerprinted. When a page changes or a
            new report appears, it is flagged here; new PDF reports are read automatically and their pretrial figures
            are queued for review before they reach the charts.
      </PageHeader>
      {DEMO_MODE && (
        <DemoNotice>
          Checking sources and approving figures are turned off in the online demo. The results below are from the last
          check run on the author&apos;s computer.
        </DemoNotice>
      )}
      <Suspense fallback={<div className="mt-8 h-96 rounded-xl border border-rule bg-surface animate-pulse" />}>
        <MonitorContent />
      </Suspense>
    </div>
  );
}

async function MonitorContent() {
  const [states, monitor, extracted] = await Promise.all([getStates(), getMonitor(), getExtracted()]);
  const sources = states.flatMap((s) => s.statsSources.map((src) => ({ state: s, src, check: monitor[src.url] })));
  const checks = Object.values(monitor);
  const lastRun = checks.map((c) => c.lastChecked).sort().reverse()[0];
  const pending = extracted.filter((e) => e.status === "pending-review");
  const manual = extracted.filter((e) => e.status === "failed");

  const tiles = [
    { label: "Sources monitored", value: sources.length },
    { label: "Last check", value: lastRun ? new Date(lastRun).toLocaleString() : "Never" },
    { label: "Updated on last check", value: checks.filter((c) => c.status === "changed").length },
    { label: "Unreachable", value: checks.filter((c) => c.status === "error").length },
    { label: "Awaiting review", value: pending.length + manual.length },
  ];

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-8">
        {tiles.map((t) => (
          <div key={t.label} className="bg-surface border border-rule rounded-xl p-4">
            <div className="text-xs text-ink-3">{t.label}</div>
            <div className="text-xl font-semibold tabular-nums mt-1">{t.value}</div>
          </div>
        ))}
      </div>

      {pending.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Figures awaiting review</h2>
          <div className="mt-3 space-y-3">
            {pending.map((r) => (
              <div key={r.id} className="bg-surface border border-rule rounded-xl p-4">
                <div className="flex flex-col sm:flex-row justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-ink-3">
                      {r.stateCode} · detected {new Date(r.detectedAt).toLocaleDateString()}
                    </div>
                    <a href={r.documentUrl} target="_blank" rel="noreferrer" className="font-medium hover:underline">
                      {r.reportTitle ?? r.documentUrl}
                    </a>
                  </div>
                  {!DEMO_MODE && <ReviewButtons id={r.id} />}
                </div>
                <table className="mt-3 text-sm w-full">
                  <tbody>
                    {r.metrics.map((m) => (
                      <tr key={`${m.key}-${m.year}`} className="border-t border-rule">
                        <td className="py-1.5 pr-4">{m.label}</td>
                        <td className="py-1.5 pr-4 tabular-nums">{m.year}</td>
                        <td className="py-1.5 pr-4 tabular-nums text-right">{formatValue(m)}</td>
                        <td className="py-1.5 text-xs text-ink-3">p. {m.source.page} — {m.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </section>
      )}

      {manual.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">New reports needing manual entry</h2>
          <p className="text-sm text-ink-2 mt-1">
            These reports were detected but could not be read automatically. Open them and add figures to
            research/stats.json.
          </p>
          <ul className="mt-3 divide-y divide-rule border border-rule rounded-xl bg-surface">
            {manual.map((r) => (
              <li key={r.id} className="p-4 flex flex-col sm:flex-row justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-ink-3">
                    {r.stateCode} · detected {new Date(r.detectedAt).toLocaleDateString()}
                  </div>
                  <a href={r.documentUrl} target="_blank" rel="noreferrer" className="text-accent hover:underline break-all">
                    {r.documentUrl}
                  </a>
                  <div className="text-xs text-ink-3 mt-0.5">{r.summary}</div>
                </div>
                {!DEMO_MODE && <ReviewButtons id={r.id} dismissOnly />}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-xl font-semibold">All sources</h2>
        <div className="mt-3 divide-y divide-rule border border-rule rounded-xl bg-surface">
          {sources.map(({ state, src, check }) => (
            <div key={`${state.code}-${src.url}`} className="p-4 flex flex-col sm:flex-row gap-3 justify-between">
              <div className="min-w-0">
                <Link href={`/states/${state.code}`} className="text-xs font-medium text-ink-2 hover:underline">
                  {state.name}
                </Link>
                <div>
                  <a href={src.url} target="_blank" rel="noreferrer" className="text-accent hover:underline break-all">
                    {src.name}
                  </a>
                </div>
                {check?.error && <div className="text-xs text-[#a8302f] mt-0.5">{check.error}</div>}
              </div>
              <MonitorBadge check={check} />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
