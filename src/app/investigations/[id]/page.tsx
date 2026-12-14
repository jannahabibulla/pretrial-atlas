import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadWorkspace } from "@/lib/datasets/store";
import { ALL_STATES } from "@/lib/state-meta";
import { RolesEditor } from "@/components/investigations/RolesEditor";
import { ChangesCard, ComplianceCard, DisparityCard, OverviewTiles, TrendCard } from "@/components/investigations/AnalysisPanels";
import { FindingsPanel } from "@/components/investigations/FindingsPanel";
import { UploadDataset } from "@/components/investigations/UploadDataset";
import { Chat } from "@/components/Chat";

export default function InvestigationPage(props: PageProps<"/investigations/[id]">) {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <Link href="/investigations" className="text-sm text-ink-2 hover:text-ink">
        ← All investigations
      </Link>
      <Suspense fallback={<div className="mt-6 h-96 rounded-xl border border-rule bg-surface animate-pulse" />}>
        <Workspace params={props.params} />
      </Suspense>
    </div>
  );
}

async function Workspace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/.test(id)) notFound();
  const ws = await loadWorkspace(id);
  if (!ws) notFound();
  const { meta, profile, analysis: a } = ws;
  const state = ALL_STATES.find((s) => s.code === meta.stateCode);
  const latest = meta.versions[meta.versions.length - 1];

  return (
    <div className="mt-4 space-y-6">
      <header>
        <h1 className="text-3xl font-semibold">{meta.name}</h1>
        <p className="text-sm text-ink-2 mt-1">
          {[meta.organization, state && <Link key="s" href={`/states/${state.code}`} className="underline">{state.name} law</Link>]
            .filter(Boolean)
            .map((x, i) => (
              <span key={i}>
                {i > 0 && " · "}
                {x}
              </span>
            ))}
          {(meta.organization || state) && " · "}
          Version {latest.n} uploaded {new Date(latest.uploadedAt).toLocaleDateString()} ({latest.fileName})
        </p>
        {meta.description && <p className="text-sm text-ink-2 mt-2 max-w-3xl">{meta.description}</p>}
      </header>

      <RolesEditor key={JSON.stringify(meta.roles)} id={meta.id} roles={meta.roles} profile={profile} note={meta.rolesNote} />

      {a.warnings.length > 0 && (
        <div className="rounded-xl bg-warn-bg border border-[#efdca8] px-4 py-3 text-sm text-warn-ink">
          {a.warnings.map((w) => (
            <p key={w}>⚠ {w}</p>
          ))}
        </div>
      )}

      <OverviewTiles a={a} />

      {a.disparities.length > 0 ? (
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Disparities</h2>
          {a.disparities.map((d) => (
            <DisparityCard key={d.column} d={d} overall={a.overall?.rate} measure={a.measures.find((m) => m.column === d.column)} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-2">Choose an outcome and at least one group column in the analysis setup to test for disparities.</p>
      )}

      {a.compliance && <ComplianceCard c={a.compliance} />}
      {a.trend && a.trend.overall.length > 1 && <TrendCard t={a.trend} outcomeLabel={a.outcomeLabel ?? "Outcome"} />}

      <section className="bg-surface border border-rule rounded-xl p-5 grid lg:grid-cols-[1fr_340px] gap-8">
        <div>
          <h2 className="text-lg font-semibold mb-3">Changes over time</h2>
          <ChangesCard a={a} />
          <h3 className="text-sm font-medium mt-6 mb-2 text-ink-2">Upload history</h3>
          <ol className="text-sm space-y-1">
            {[...meta.versions].reverse().map((v) => (
              <li key={v.n} className="flex justify-between gap-4 border-b border-rule last:border-0 py-1">
                <span>
                  v{v.n} · {v.fileName}
                  {v.note && <span className="text-ink-3"> · {v.note}</span>}
                </span>
                <span className="text-ink-3 tabular-nums shrink-0">
                  {v.rowCount.toLocaleString()} rows · {new Date(v.uploadedAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Upload a newer extract</h3>
          <UploadDataset datasetId={meta.id} />
        </div>
      </section>

      <FindingsPanel key={meta.findings?.generatedAt ?? "none"} meta={meta} analysis={a} />

      <section>
        <h2 className="text-2xl font-semibold mb-1">Ask about this dataset</h2>
        <p className="text-sm text-ink-2 mb-4">Answers use this dataset&apos;s aggregate results and the linked state law.</p>
        <Chat
          endpoint={`/api/datasets/${meta.id}/chat`}
          reportTitle={`Investigation Q&A: ${meta.name}`}
          minHeight=""
          placeholder="e.g. Is the gap by race explained by charge level?"
          suggestions={[
            "Which disparities are largest, and do they survive adjustment?",
            "Are statutory hearing deadlines being met, and for whom are they missed most?",
            "What changed since the previous upload?",
            "What additional data should I request to test these findings?",
          ]}
        />
      </section>

      <details className="text-sm">
        <summary className="cursor-pointer text-ink-2">Column profile ({profile.length} columns)</summary>
        <table className="w-full mt-2 bg-surface border border-rule rounded-xl">
          <thead>
            <tr className="text-left text-ink-2 border-b border-rule">
              <th className="p-2 font-medium">Column</th>
              <th className="p-2 font-medium">Type</th>
              <th className="p-2 font-medium text-right">Distinct</th>
              <th className="p-2 font-medium text-right">Missing</th>
              <th className="p-2 font-medium">Values / range</th>
            </tr>
          </thead>
          <tbody>
            {profile.map((c) => (
              <tr key={c.name} className="border-b border-rule last:border-0">
                <td className="p-2 font-medium">{c.name}</td>
                <td className="p-2 text-ink-2">{c.type}</td>
                <td className="p-2 text-right tabular-nums">{c.distinct.toLocaleString()}</td>
                <td className="p-2 text-right tabular-nums">{c.missing.toLocaleString()}</td>
                <td className="p-2 text-ink-2 text-xs">
                  {c.top
                    ? c.top.slice(0, 6).map((t) => `${t.value} (${t.count.toLocaleString()})`).join(", ")
                    : c.min !== undefined
                      ? `${c.min} – ${c.max}`
                      : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
