import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import Link from "next/link";
import { listDatasets } from "@/lib/datasets/store";
import { UploadDataset } from "@/components/investigations/UploadDataset";
import { DemoNotice } from "@/components/DemoNotice";
import { DEMO_MODE } from "@/lib/demo";

export default function InvestigationsPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <PageHeader icon="search" eyebrow="Oversight" title="Investigations">
        Upload institutional records such as jail bookings, release decisions or court hearing logs. The platform tests for
        disparities across groups, checks statutory deadlines, tracks how results change from one upload to the next,
        and drafts findings for you to review.
      </PageHeader>
      {DEMO_MODE && (
        <DemoNotice>
          Uploading records is turned off in the online demo, because the site has no logins and anything uploaded would be
          visible to everyone. Run Pretrial Atlas on your own computer to try Investigations with the synthetic sample files.
        </DemoNotice>
      )}

      <div className="grid lg:grid-cols-[1fr_400px] gap-6 items-start">
        <section>
          <h2 className="text-xl font-semibold mb-3">Your datasets</h2>
          <Suspense fallback={<div className="h-40 rounded-xl border border-rule bg-surface animate-pulse" />}>
            <DatasetList />
          </Suspense>
        </section>
        <aside className="bg-surface border border-rule rounded-xl p-5">
          <h2 className="text-lg font-semibold mb-3">New investigation</h2>
          {DEMO_MODE ? <p className="text-sm text-ink-3">Turned off in the online demo.</p> : <UploadDataset />}
          <div className="mt-5 pt-4 border-t border-rule text-xs text-ink-3 leading-relaxed space-y-2">
            <p>
              <strong className="text-ink-2">Privacy:</strong> records are stored only on this server. The AI analyst
              sees column summaries and aggregate statistics, never individual rows.
            </p>
            <p>
              <strong className="text-ink-2">Try it:</strong> the <code>samples/</code> folder has two SYNTHETIC booking
              files (invented records with built-in patterns). Upload the 2022–2024 file, then the 2022–2025 file as a
              new version.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

async function DatasetList() {
  const datasets = await listDatasets();
  if (!datasets.length) {
    return (
      <div className="rounded-xl border border-dashed border-rule p-8 text-sm text-ink-2">
        No datasets yet. Upload a file to start an investigation.
      </div>
    );
  }
  return (
    <ul className="space-y-3">
      {datasets.map((d) => {
        const latest = d.versions[d.versions.length - 1];
        return (
          <li key={d.id}>
            <Link
              href={`/investigations/${d.id}`}
              className="block bg-surface border border-rule rounded-xl p-4 hover:border-ink-3"
            >
              <div className="flex justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-medium">{d.name}</div>
                  <div className="text-xs text-ink-3 mt-0.5">
                    {[d.organization, d.stateCode].filter(Boolean).join(" · ") || "No source set"}
                  </div>
                </div>
                <div className="text-right text-xs text-ink-2 shrink-0">
                  <div className="tabular-nums">{latest.rowCount.toLocaleString()} rows</div>
                  <div>
                    {d.versions.length} version{d.versions.length === 1 ? "" : "s"} · updated{" "}
                    {new Date(d.updatedAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
              {d.findings && <div className="text-xs text-accent mt-2">AI findings drafted</div>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
