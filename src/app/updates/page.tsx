import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { SourceSummarizer } from "@/components/updates/SourceSummarizer";
import { UpdatesFeed } from "@/components/updates/UpdatesFeed";
import { formatUpdateDate, getUpdates } from "@/lib/updates";

export default function UpdatesPage() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader icon="bell" eyebrow="What's new" title="Updates and source summaries">
        The newest pretrial changes the site knows about: new laws and court orders, newly published official data, and
        changes found on monitored court websites. Summarize any new report or article on the right.
      </PageHeader>
      <div className="grid lg:grid-cols-[1fr_460px] gap-8 items-start">
        <section>
          <h2 className="text-xl font-semibold mb-4">Latest updates</h2>
          <Suspense fallback={<div className="h-96 rounded-xl border border-rule bg-surface animate-pulse" />}>
            <Feed />
          </Suspense>
        </section>
        <aside className="bg-surface border border-rule rounded-2xl p-5 lg:sticky lg:top-20">
          <h2 className="text-xl font-semibold">Source summarizer</h2>
          <p className="text-sm text-ink-2 mt-1 mb-4">
            Get the key points, figures, topics and states from a report, article, court order or web page.
          </p>
          <SourceSummarizer />
        </aside>
      </div>
    </div>
  );
}

async function Feed() {
  const { recent, upcoming } = await getUpdates();
  const all = [...upcoming, ...recent];
  const dates = Object.fromEntries(all.map((u) => [u.date, formatUpdateDate(u.date)]));
  return (
    <>
      {upcoming.length > 0 && (
        <div className="mb-6 rounded-xl border border-rule bg-surface p-4">
          <h3 className="text-sm font-semibold">Coming up</h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {upcoming.map((u) => (
              <li key={u.id}>
                <span className="text-ink-3 tabular-nums">{dates[u.date]}</span> · {u.stateName}: {u.title}
              </li>
            ))}
          </ul>
        </div>
      )}
      <UpdatesFeed updates={recent} dates={dates} />
    </>
  );
}
