import { Suspense } from "react";
import Link from "next/link";
import { USMap, type StateSummary } from "@/components/USMap";
import { UserGuide } from "@/components/UserGuide";
import { getExtracted, getMergedStats, getMonitor, getReforms, getStates } from "@/lib/data";
import { Icon } from "@/components/Icons";
import { RULES } from "@/lib/case/rules";
import { KIND_LABEL, formatUpdateDate, getUpdates } from "@/lib/updates";
import { ALL_STATES } from "@/lib/state-meta";
import { formatValue, pickHeadline } from "@/lib/format";

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-[#0f1b2d] text-white">
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "44px 44px" }}
        />
        <div aria-hidden className="absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-accent/30 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-6 pt-14 pb-28">
          <div className="grid lg:grid-cols-[1fr_380px] gap-10 items-start">
          <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-[#c9d3e2]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5fb3ff]" />
            A legal research tool for pretrial justice in all 50 states
          </p>
          <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-semibold max-w-4xl leading-[1.05] text-white">
            Pretrial justice, state by state.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#c9d3e2]">
            See how every state decides who stays in jail before trial, what the official numbers show, and how one case
            would be handled under different states&apos; rules.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 text-sm">
            <Link href="/assistant" className="inline-flex items-center gap-2 rounded-lg bg-white text-[#0f1b2d] font-semibold px-5 py-2.5 hover:bg-[#e8eef7]">
              Ask a data question <Icon name="arrow" size={16} />
            </Link>
            <Link href="/compare" className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-2.5 font-medium hover:bg-white/10">
              Compare a case across states
            </Link>
            <a href="#guide" className="inline-flex items-center px-3 py-2.5 text-[#c9d3e2] hover:text-white underline">
              How to use this site
            </a>
          </div>
          </div>
          <Suspense fallback={<div className="h-72 rounded-2xl border border-white/10 bg-white/5" />}>
            <LatestUpdates />
          </Suspense>
          </div>
          <Suspense fallback={<div className="mt-12 h-[76px]" />}>
            <HeroStats />
          </Suspense>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-6 -mt-16 relative">
        <div className="rounded-2xl bg-surface shadow-[0_20px_50px_-20px_rgba(15,27,45,0.35)] border border-rule p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <h2 className="text-2xl font-semibold">Explore the map</h2>
            <p className="text-sm text-ink-3">Click a state to preview it, double-click to open its full page.</p>
          </div>
          <Suspense fallback={<div className="h-[560px] rounded-xl bg-paper animate-pulse" />}>
            <MapWithData />
          </Suspense>
        </div>
        <UserGuide />
      </div>
    </>
  );
}

async function LatestUpdates() {
  const { recent } = await getUpdates();
  const top = recent.slice(0, 3);
  return (
    <aside className="rounded-2xl border border-white/15 bg-white/[0.06] backdrop-blur p-5 shadow-[0_20px_50px_-25px_rgba(0,0,0,0.6)]">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#5fb3ff] opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#5fb3ff]" />
          </span>
          Most recent updates
        </h2>
        <Icon name="bell" size={16} className="text-[#9fb0c7]" />
      </div>
      {top.length === 0 ? (
        <p className="mt-3 text-sm text-[#c9d3e2]">No updates yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-white/10">
          {top.map((u) => (
            <li key={u.id} className="py-3 first:pt-1">
              <Link href={u.href} className="group block">
                <p className="text-[11px] uppercase tracking-wide text-[#8fb8e8]">
                  {formatUpdateDate(u.date)} · {KIND_LABEL[u.kind]} · {u.stateName}
                </p>
                <p className="mt-0.5 text-sm font-medium leading-snug text-white group-hover:underline">{u.title}</p>
                <p className="mt-0.5 text-xs text-[#9fb0c7] line-clamp-2">{u.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/updates" className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-white hover:underline">
        See all updates and summarize a source <Icon name="arrow" size={14} />
      </Link>
    </aside>
  );
}

async function HeroStats() {
  const [states, stats, reforms] = await Promise.all([getStates(), getMergedStats(), getReforms()]);
  const figures = Object.values(stats).reduce((n, s) => n + s.metrics.length, 0);
  const items = [
    { value: states.length, label: "states with sourced law summaries" },
    { value: figures.toLocaleString(), label: "official pretrial figures" },
    { value: reforms.length, label: "reforms in the state timelines" },
    { value: RULES.length, label: "states in the case comparison" },
  ];
  return (
    <dl className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10">
      {items.map((i) => (
        <div key={i.label} className="bg-[#0f1b2d]/80 px-5 py-4">
          <dt className="sr-only">{i.label}</dt>
          <dd className="font-serif text-3xl font-semibold text-white tabular-nums">{i.value}</dd>
          <dd className="text-xs text-[#9fb0c7] mt-1">{i.label}</dd>
        </div>
      ))}
    </dl>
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
