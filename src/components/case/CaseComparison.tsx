"use client";
import { useMemo, useState } from "react";
import { CaseInput } from "./CaseInput";
import { DownloadPdfButton } from "../DownloadPdfButton";
import { DEFAULT_CASE, type CaseFacts } from "@/lib/case/types";
import { PATH_LABEL, type Path, type StateOutcome } from "@/lib/case/outcome";
import { RULES, rulesFor } from "@/lib/case/rules";
import { buildCaseReport, describeCase } from "@/lib/case/report";

const MAX = 6;
const YN = { yes: "Yes", no: "No", possible: "Possible", rare: "Rare" } as const;
/** Darker = more restrictive. Neutral ramp so no outcome reads as "good" or "bad". */
const PATH_STYLE: Record<Path, string> = {
  "detention-presumed": "bg-[#1f2328] text-white",
  "detention-possible": "bg-[#4a5160] text-white",
  "money-bail-possible": "bg-[#8a93a3] text-white",
  "release-conditions": "bg-[#d5dae2] text-ink",
  "release-required": "bg-[#eef1f5] text-ink border border-rule",
};

export function CaseComparison() {
  const [c, setC] = useState<CaseFacts>(DEFAULT_CASE);
  const [picked, setPicked] = useState<string[]>(RULES.map((r) => r.code).slice(0, MAX));
  const states = useMemo(() => {
    const codes = [c.homeState, ...picked.filter((p) => p !== c.homeState)].slice(0, MAX);
    return codes.map(rulesFor).filter((r) => r !== undefined);
  }, [c.homeState, picked]);
  const outcomes = states.map((r) => r.evaluate(c));

  return (
    <div className="grid lg:grid-cols-[420px_1fr] gap-6 items-start">
      <section className="bg-surface border border-rule rounded-xl p-5">
        <h2 className="text-lg font-semibold mb-3">The case</h2>
        <CaseInput value={c} onChange={setC} states={RULES.map(({ code, name }) => ({ code, name }))} />
      </section>

      <div className="space-y-6 min-w-0">
        <section className="bg-surface border border-rule rounded-xl p-5">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold">Compare across states</h2>
              <p className="text-sm text-ink-2 mt-0.5">{describeCase(c)}</p>
            </div>
            <DownloadPdfButton label="Download comparison (PDF)" report={() => buildCaseReport(c, outcomes)} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-sm" role="group" aria-label="States to compare">
            {RULES.map((r) => {
              const home = r.code === c.homeState;
              const on = home || picked.includes(r.code);
              return (
                <button
                  key={r.code}
                  disabled={home}
                  aria-pressed={on}
                  onClick={() => setPicked((p) => (p.includes(r.code) ? p.filter((x) => x !== r.code) : [...p, r.code]))}
                  className={`rounded-full px-3 py-1 border ${on ? "bg-ink text-white border-ink" : "border-rule text-ink-2 hover:border-ink-3"} ${home ? "cursor-default" : ""}`}
                  title={home ? "Your state is always included" : undefined}
                >
                  {r.name}
                  {home && " (yours)"}
                </button>
              );
            })}
          </div>
          <SummaryTable outcomes={outcomes} home={c.homeState} />
        </section>

        {outcomes.map((o) => (
          <StateCard key={o.code} o={o} home={o.code === c.homeState} />
        ))}
      </div>
    </div>
  );
}

function PathBadge({ path }: { path: Path }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${PATH_STYLE[path]}`}>{PATH_LABEL[path]}</span>;
}

function SummaryTable({ outcomes, home }: { outcomes: StateOutcome[]; home: string }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-ink-2 border-b border-rule">
            <th className="py-1.5 pr-3 font-medium">State</th>
            <th className="py-1.5 pr-3 font-medium">Where the rules point</th>
            <th className="py-1.5 pr-3 font-medium">Held because they can&apos;t pay?</th>
            <th className="py-1.5 pr-3 font-medium">Held with no bail option?</th>
            <th className="py-1.5 font-medium">PSA estimate</th>
          </tr>
        </thead>
        <tbody>
          {outcomes.map((o) => (
            <tr key={o.code} className="border-b border-rule last:border-0 align-top">
              <td className="py-2 pr-3 font-medium whitespace-nowrap">
                <a href={`#case-${o.code}`} className="hover:underline">
                  {o.name}
                </a>
                {o.code === home && <span className="text-ink-3 font-normal"> (yours)</span>}
              </td>
              <td className="py-2 pr-3">
                <PathBadge path={o.path} />
                <div className="text-ink-2 mt-1">{o.headline}</div>
              </td>
              <td className="py-2 pr-3">{YN[o.heldForMoney]}</td>
              <td className="py-2 pr-3">{YN[o.heldWithoutBail]}</td>
              <td className="py-2 tabular-nums whitespace-nowrap text-ink-2">
                {o.psa ? `FTA ${o.psa.result.scaled.fta} · NCA ${o.psa.result.scaled.nca}${o.psa.result.violenceFlag ? " · flag" : ""}` : "Not used"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StateCard({ o, home }: { o: StateOutcome; home: boolean }) {
  const gaps = rulesFor(o.code)?.gaps ?? [];
  return (
    <section id={`case-${o.code}`} className="bg-surface border border-rule rounded-xl p-5 scroll-mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">
          {o.name}
          {home && <span className="text-ink-3 font-normal text-base"> (your state)</span>}
        </h2>
        <PathBadge path={o.path} />
      </div>
      <p className="text-sm text-ink-2 mt-1">{o.system}</p>
      <p className="mt-3 font-medium">{o.headline}</p>
      {o.psa && (
        <div className="mt-3 rounded-lg bg-[#f6f7f8] p-3 text-sm">
          <span className="font-medium tabular-nums">
            PSA estimate: FTA {o.psa.result.scaled.fta} of 6, NCA {o.psa.result.scaled.nca} of 6, violence flag {o.psa.result.violenceFlag ? "yes" : "no"}.
          </span>{" "}
          <span className="text-ink-2">{o.psa.recommendation}</span>
        </div>
      )}
      <ol className="mt-4 space-y-3 text-sm">
        {o.steps.map((s, i) => (
          <li key={i} className="grid grid-cols-[1.5rem_1fr] gap-2">
            <span className="text-ink-3 tabular-nums">{i + 1}.</span>
            <div>
              <div className="font-medium">{s.stage}</div>
              <p className="text-ink-2 mt-0.5">{s.text}</p>
              {s.cites?.length ? (
                <p className="text-xs mt-1 text-ink-3">
                  {s.cites.map((ct, j) => (
                    <span key={ct.cite}>
                      {j > 0 && " · "}
                      <a href={ct.url} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                        {ct.cite}
                      </a>
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      {(o.caveats.length > 0 || gaps.length > 0) && (
        <div className="mt-4 border-t border-rule pt-3 text-xs text-ink-3 space-y-1">
          <div className="font-medium text-ink-2">Limits</div>
          {[...o.caveats, ...gaps].map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
      )}
    </section>
  );
}
