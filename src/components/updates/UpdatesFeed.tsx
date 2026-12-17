"use client";
import Link from "next/link";
import { useState } from "react";
import type { Update, UpdateKind } from "@/lib/updates";

const KINDS: [UpdateKind | "all", string][] = [
  ["all", "All"],
  ["reform", "Law and policy"],
  ["report", "Official data"],
  ["source", "Court websites"],
  ["review", "New reports"],
];
export const KIND_STYLE: Record<UpdateKind, string> = {
  reform: "bg-[#e7effa] text-[#0e3d7e]",
  report: "bg-[#eaf3ee] text-[#1f5b3a]",
  source: "bg-[#f3eee6] text-[#6b4a12]",
  review: "bg-[#f1ecf6] text-[#4f2f73]",
};
export const KIND_SHORT: Record<UpdateKind, string> = { reform: "Law & policy", report: "Official data", source: "Court website", review: "New report" };

export function UpdatesFeed({ updates, dates }: { updates: Update[]; dates: Record<string, string> }) {
  const [kind, setKind] = useState<UpdateKind | "all">("all");
  const [state, setState] = useState("all");
  const [limit, setLimit] = useState(15);
  const states = [...new Map(updates.map((u) => [u.state, u.stateName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const shown = updates.filter((u) => (kind === "all" || u.kind === kind) && (state === "all" || u.state === state));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {KINDS.map(([k, label]) => (
          <button
            key={k}
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={`rounded-full px-3 py-1 text-sm border ${kind === k ? "bg-ink text-white border-ink" : "border-rule text-ink-2 hover:border-ink-3"}`}
          >
            {label}
          </button>
        ))}
        <select
          value={state}
          onChange={(e) => setState(e.target.value)}
          aria-label="Filter by state"
          className="ml-auto border border-rule rounded-md px-2 py-1 text-sm bg-surface"
        >
          <option value="all">All states</option>
          {states.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <ol className="mt-5 relative border-l border-rule ml-2">
        {shown.slice(0, limit).map((u) => (
          <li key={u.id} className="ml-5 pb-6 last:pb-0">
            <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-accent ring-4 ring-paper" aria-hidden />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <time className="font-medium text-ink-2">{dates[u.date]}</time>
              <span className={`rounded px-1.5 py-0.5 font-medium ${KIND_STYLE[u.kind]}`}>{KIND_SHORT[u.kind]}</span>
              <Link href={`/states/${u.state}`} className="text-ink-3 hover:underline">
                {u.stateName}
              </Link>
            </div>
            <h3 className="mt-1 font-semibold leading-snug">{u.title}</h3>
            <p className="text-sm text-ink-2 mt-0.5">{u.summary}</p>
            {u.details && u.details.length > 0 && (
              <ul className="mt-1.5 text-xs text-ink-3 space-y-0.5">
                {u.details.map((d) => (
                  <li key={d}>+ {d.length > 180 ? `${d.slice(0, 177)}…` : d}</li>
                ))}
              </ul>
            )}
            <div className="mt-1.5 flex gap-3 text-xs">
              <Link href={u.href} className="text-accent hover:underline">
                {u.kind === "source" || u.kind === "review" ? "Open in Source monitor" : `Open ${u.stateName}`}
              </Link>
              {u.sourceUrl && (
                <a href={u.sourceUrl} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                  Source
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>
      {shown.length === 0 && <p className="text-sm text-ink-3 mt-4">No updates match these filters.</p>}
      {shown.length > limit && (
        <button onClick={() => setLimit((l) => l + 15)} className="mt-4 rounded-md border border-rule px-3 py-1.5 text-sm hover:border-ink-3">
          Show more ({shown.length - limit} left)
        </button>
      )}
    </div>
  );
}
