import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MetricChart } from "@/components/MetricChart";
import { MonitorBadge } from "@/components/MonitorBadge";
import { DownloadPdfButton } from "@/components/DownloadPdfButton";
import { buildStateReport } from "@/lib/report-markdown";
import { getExtracted, getMergedStats, getMonitor, getReforms, getState } from "@/lib/data";
import { formatReformDate } from "@/lib/reforms";
import { ALL_STATES } from "@/lib/state-meta";
import { groupMetrics } from "@/lib/format";
import { FRAMEWORK_COLORS, FRAMEWORK_LABELS, type Citation } from "@/lib/types";

export function generateStaticParams() {
  return ALL_STATES.map((s) => ({ code: s.code }));
}

export default function StatePage(props: PageProps<"/states/[code]">) {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <Link href="/" className="text-sm text-ink-2 hover:text-ink">
        ← All states
      </Link>
      <Suspense fallback={<div className="mt-6 h-96 rounded-xl border border-rule bg-surface animate-pulse" />}>
        <StateContent params={props.params} />
      </Suspense>
    </div>
  );
}

async function StateContent({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const meta = ALL_STATES.find((s) => s.code === code);
  if (!meta) notFound();

  const [law, stats, monitor, extracted, allReforms] = await Promise.all([
    getState(code),
    getMergedStats(),
    getMonitor(),
    getExtracted(),
    getReforms(),
  ]);
  const reforms = allReforms.filter((r) => r.state === code);
  const metrics = stats[code]?.metrics ?? [];
  const groups = groupMetrics(metrics);
  const pending = extracted.filter((e) => e.stateCode === code && e.status === "pending-review");

  return (
    <article className="mt-4">
      <header className="pb-6 border-b border-rule">
        <h1 className="text-4xl font-semibold">{meta.name}</h1>
        {law ? (
          <>
            <div className="mt-2 inline-flex items-center gap-2 text-sm text-ink-2">
              <span className="w-3 h-3 rounded-sm" style={{ background: FRAMEWORK_COLORS[law.framework] }} />
              {FRAMEWORK_LABELS[law.framework]}
            </div>
            <p className="mt-3 max-w-3xl text-ink-2 leading-relaxed">{law.frameworkSummary}</p>
          </>
        ) : (
          <p className="mt-3 text-ink-2">Legal research for this state has not been loaded yet.</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <Link
            href={`/assistant?q=${encodeURIComponent(`Summarize ${meta.name}'s pretrial release law and its latest statistics.`)}`}
            className="rounded-md border border-rule bg-surface px-3 py-1.5 hover:border-ink-3"
          >
            Ask the assistant about {meta.name}
          </Link>
          <DownloadPdfButton
            label="Download state report (PDF)"
            report={{ ...buildStateReport(meta.name, law, stats[code], reforms), subtitle: "Statutes, court rules and official pretrial statistics" }}
          />
        </div>
      </header>

      {/* ---------- Data ---------- */}
      <section className="py-8 border-b border-rule">
        <h2 className="text-2xl font-semibold">Pretrial statistics</h2>
        <p className="text-sm text-ink-2 mt-1 max-w-3xl">
          Figures taken from official court publications. Each chart links to the report it came from; hover a point
          for its date and page.
        </p>
        {stats[code]?.notes && <p className="text-xs text-ink-3 mt-2 max-w-3xl">Note: {stats[code].notes}</p>}

        {groups.length ? (
          <div className="grid md:grid-cols-2 gap-4 mt-5">
            {groups.map(([key, series]) => (
              <MetricChart key={key} series={series} stateName={meta.name} reforms={reforms} />
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-xl border border-dashed border-rule p-6 text-sm text-ink-2">
            No verified statewide pretrial figures have been loaded for {meta.name} yet. The sources below are
            monitored; when a new report is published, figures are extracted and queued for review.
          </div>
        )}

        {pending.length > 0 && (
          <div className="mt-6 rounded-xl bg-warn-bg border border-[#efdca8] p-5">
            <h3 className="font-semibold text-warn-ink">Newly detected reports — awaiting review</h3>
            <p className="text-xs text-warn-ink/80 mt-1">
              These figures were extracted automatically from reports that appeared after the last review. Check them
              against the report before relying on them.
            </p>
            {pending.map((r) => (
              <div key={r.id} className="mt-4">
                <a href={r.documentUrl} target="_blank" rel="noreferrer" className="text-sm font-medium underline">
                  {r.reportTitle ?? r.documentUrl}
                </a>
                {r.summary && <p className="text-sm text-ink-2 mt-1">{r.summary}</p>}
                <div className="grid md:grid-cols-2 gap-4 mt-3">
                  {groupMetrics(r.metrics).map(([key, series]) => (
                    <MetricChart key={key} series={series} stateName={meta.name} pending />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ---------- Law ---------- */}
      {law && (
        <section className="py-8 border-b border-rule grid lg:grid-cols-[1fr_320px] gap-10">
          <div>
            <h2 className="text-2xl font-semibold">Governing law</h2>
            {law.constitution && (
              <LawBlock heading="Constitutional right to bail" items={[{ ...law.constitution }]} />
            )}
            <LawBlock heading="Statutes" items={law.statutes} />
            <LawBlock heading="Court rules" items={law.courtRules} />
            {law.notes && (
              <p className="mt-6 text-xs text-ink-3 leading-relaxed">
                Research notes: {law.notes}
                {!law.verified && " Some items above could not be fully verified against official text."}
              </p>
            )}
          </div>
          <aside className="space-y-5 text-sm">
            <Fact label="Preventive detention" value={law.preventiveDetention} />
            <Fact label="Hearing timelines" value={law.timelines} />
            <Fact label="Risk assessment tool" value={law.riskAssessment} />
            {reforms.length > 0 && (
              <div>
                <div className="text-xs uppercase tracking-wide text-ink-3 mb-2">Reform timeline</div>
                <ol className="border-l border-rule pl-4 space-y-3">
                  {reforms.map((r) => (
                    <li key={`${r.date}-${r.title}`}>
                      <div className="font-medium tabular-nums">
                        {formatReformDate(r)}
                        {r.major && (
                          <span className="ml-2 rounded bg-[#eef5fe] px-1.5 py-0.5 text-[10px] font-medium text-accent-ink align-middle">
                            tested on charts
                          </span>
                        )}
                      </div>
                      <div className="text-ink-2">{r.description}</div>
                      {r.source?.url && (
                        <a href={r.source.url} target="_blank" rel="noreferrer" className="text-xs text-accent hover:underline">
                          Source
                        </a>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </aside>
        </section>
      )}

      {/* ---------- Sources ---------- */}
      {law && (
        <section className="py-8">
          <h2 className="text-2xl font-semibold">Official data sources</h2>
          <p className="text-sm text-ink-2 mt-1">Checked automatically for new reports.</p>
          <div className="mt-4 divide-y divide-rule border border-rule rounded-xl bg-surface">
            {law.statsSources.map((s) => (
              <div key={s.url} className="p-4 flex flex-col sm:flex-row sm:items-start gap-3 justify-between">
                <div className="min-w-0">
                  <a href={s.url} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">
                    {s.name}
                  </a>
                  <div className="text-xs text-ink-3 mt-0.5">
                    {s.publisher} · {s.cadence} · {s.format}
                    {s.coversPretrial ? " · includes pretrial data" : ""}
                  </div>
                  {s.notes && <p className="text-sm text-ink-2 mt-1">{s.notes}</p>}
                </div>
                <MonitorBadge check={monitor[s.url]} />
              </div>
            ))}
            {!law.statsSources.length && <div className="p-4 text-sm text-ink-2">No official source identified yet.</div>}
          </div>
        </section>
      )}
    </article>
  );
}

function LawBlock({ heading, items }: { heading: string; items: Citation[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-6">
      <h3 className="text-xs uppercase tracking-wide text-ink-3 font-sans">{heading}</h3>
      <ul className="mt-2 space-y-4">
        {items.map((c) => (
          <li key={c.citation}>
            <div className="font-medium">
              {c.url ? (
                <a href={c.url} target="_blank" rel="noreferrer" className="hover:underline">
                  {c.citation}
                </a>
              ) : (
                c.citation
              )}
              {c.title && <span className="text-ink-2 font-normal"> — {c.title}</span>}
            </div>
            <p className="text-sm text-ink-2 mt-0.5 leading-relaxed">{c.summary}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Fact({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-ink-3 mb-1">{label}</div>
      <div className="text-ink-2 leading-relaxed">{value}</div>
    </div>
  );
}
