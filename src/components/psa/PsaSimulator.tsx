"use client";
import { useState } from "react";
import { DEFAULT_INPUTS, RAW_MAX, scorePsa, whatIf, type Outcome, type PsaInputs, type PsaResult } from "@/lib/psa";
import { buildPsaReport } from "@/lib/psa-report";
import { DownloadPdfButton } from "../DownloadPdfButton";

const OUTCOMES: { id: Outcome; name: string; short: string }[] = [
  { id: "fta", name: "Failure to appear", short: "FTA" },
  { id: "nca", name: "New criminal arrest", short: "NCA" },
  { id: "nvca", name: "New violent criminal activity", short: "NVCA" },
];

export function PsaSimulator() {
  const [a, setA] = useState<PsaInputs>(DEFAULT_INPUTS);
  const [b, setB] = useState<PsaInputs | null>(null);
  const [tab, setTab] = useState<"a" | "b">("a");
  const current = tab === "a" || !b ? a : b;
  const setCurrent = (next: PsaInputs) => (tab === "a" || !b ? setA(next) : setB(next));
  const ra = scorePsa(a);
  const rb = b ? scorePsa(b) : null;
  const shown = tab === "b" && rb ? rb : ra;

  return (
    <div className="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
      <section className="bg-surface border border-rule rounded-xl p-5 lg:sticky lg:top-4">
        <div className="flex items-center gap-2 mb-4">
          <ProfileTab active={tab === "a"} onClick={() => setTab("a")}>
            Profile A
          </ProfileTab>
          {b ? (
            <>
              <ProfileTab active={tab === "b"} onClick={() => setTab("b")}>
                Profile B
              </ProfileTab>
              <button
                className="ml-auto text-xs text-ink-2 underline hover:text-ink"
                onClick={() => {
                  setB(null);
                  setTab("a");
                }}
              >
                Remove B
              </button>
            </>
          ) : (
            <button
              className="ml-auto rounded-md border border-rule px-2.5 py-1 text-xs hover:border-ink-3"
              onClick={() => {
                setB({ ...a });
                setTab("b");
              }}
            >
              + Compare with Profile B
            </button>
          )}
        </div>
        <Inputs value={current} onChange={setCurrent} />
        <button className="mt-4 text-xs text-ink-2 underline hover:text-ink" onClick={() => setCurrent(DEFAULT_INPUTS)}>
          Reset this profile
        </button>
      </section>

      <div className="space-y-6">
        <section className="bg-surface border border-rule rounded-xl p-5" aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{b ? (tab === "a" ? "Profile A" : "Profile B") : "Scores"}</h2>
              <p className="text-sm text-ink-2">Lower scores indicate a greater likelihood of pretrial success.</p>
            </div>
            <DownloadPdfButton label="Download simulation (PDF)" report={() => buildPsaReport(a, b)} />
          </div>
          <div className="mt-4 grid sm:grid-cols-3 gap-4">
            <ScaleCard title="Failure to appear" short="FTA" raw={shown.raw.fta} max={RAW_MAX.fta} score={shown.scaled.fta} />
            <ScaleCard title="New criminal arrest" short="NCA" raw={shown.raw.nca} max={RAW_MAX.nca} score={shown.scaled.nca} />
            <FlagCard raw={shown.raw.nvca} scaled={shown.scaled.nvca} flag={shown.violenceFlag} />
          </div>
        </section>

        {rb && <Comparison a={ra} b={rb} />}

        <section className="bg-surface border border-rule rounded-xl p-5">
          <h2 className="text-lg font-semibold">Where the points come from</h2>
          <p className="text-sm text-ink-2 mt-0.5">
            Each factor adds points to some outcomes and not others. A dash means the factor isn&apos;t used for that outcome.
          </p>
          <Breakdown result={shown} />
        </section>

        <WhatIf inputs={current} />
      </div>
    </div>
  );
}

function ProfileTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md px-3 py-1 text-sm ${active ? "bg-ink text-white" : "border border-rule text-ink-2 hover:border-ink-3"}`}
      aria-pressed={active}
    >
      {children}
    </button>
  );
}

function Inputs({ value: v, onChange }: { value: PsaInputs; onChange: (v: PsaInputs) => void }) {
  const set = <K extends keyof PsaInputs>(k: K, val: PsaInputs[K]) => onChange({ ...v, [k]: val });
  const violentNoClass = v.priorViolent > 0 && !v.priorMisdemeanor && !v.priorFelony;
  return (
    <div className="space-y-4 text-sm">
      <label className="block">
        <span className="font-medium">Age at current arrest</span>
        <input
          type="number"
          min={14}
          max={99}
          value={v.age}
          onChange={(e) => set("age", Math.max(14, Math.min(99, Number(e.target.value) || 0)))}
          className="mt-1 block w-24 border border-rule rounded-md px-2 py-1.5 bg-surface tabular-nums"
        />
      </label>
      <Fieldset title="Current charge">
        <Toggle label="Current offense is violent" checked={v.currentViolent} onChange={(x) => set("currentViolent", x)} />
        <Toggle label="Had a pending charge at the time of the arrest" checked={v.pendingCharge} onChange={(x) => set("pendingCharge", x)} />
      </Fieldset>
      <Fieldset title="Criminal history">
        <Toggle label="Prior misdemeanor conviction" checked={v.priorMisdemeanor} onChange={(x) => set("priorMisdemeanor", x)} />
        <Toggle label="Prior felony conviction" checked={v.priorFelony} onChange={(x) => set("priorFelony", x)} />
        <Choice
          label="Prior violent convictions"
          value={v.priorViolent}
          options={[
            [0, "None"],
            [1, "1 or 2"],
            [3, "3 or more"],
          ]}
          onChange={(x) => set("priorViolent", x as PsaInputs["priorViolent"])}
        />
        {violentNoClass && (
          <p className="text-xs text-warn-ink bg-warn-bg rounded-md px-2 py-1">
            A violent conviction is also a misdemeanor or felony conviction. It counts as a prior conviction; mark which kind for the NCA score.
          </p>
        )}
        <Toggle label="Prior sentence to incarceration" checked={v.priorIncarceration} onChange={(x) => set("priorIncarceration", x)} />
      </Fieldset>
      <Fieldset title="Court appearance history">
        <Choice
          label="Failures to appear in the past 2 years"
          value={v.ftaRecent}
          options={[
            [0, "None"],
            [1, "Just 1"],
            [2, "2 or more"],
          ]}
          onChange={(x) => set("ftaRecent", x as PsaInputs["ftaRecent"])}
        />
        <Toggle label="Failure to appear older than 2 years" checked={v.ftaOld} onChange={(x) => set("ftaOld", x)} />
      </Fieldset>
    </div>
  );
}

function Fieldset({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2 border-t border-rule pt-3">
      <legend className="text-xs uppercase tracking-wide text-ink-3 pr-2">{title}</legend>
      {children}
    </fieldset>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 accent-[#257de0]" />
      <span>{label}</span>
    </label>
  );
}

function Choice({ label, value, options, onChange }: { label: string; value: number; options: [number, string][]; onChange: (v: number) => void }) {
  return (
    <div>
      <div>{label}</div>
      <div className="mt-1 inline-flex rounded-md border border-rule overflow-hidden" role="radiogroup" aria-label={label}>
        {options.map(([val, text]) => (
          <button
            key={val}
            type="button"
            role="radio"
            aria-checked={value === val}
            onClick={() => onChange(val)}
            className={`px-2.5 py-1 text-xs border-r border-rule last:border-r-0 ${value === val ? "bg-ink text-white" : "hover:bg-[#f2f3f5]"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function ScaleCard({ title, short, raw, max, score }: { title: string; short: string; raw: number; max: number; score: number }) {
  return (
    <div className="rounded-lg border border-rule p-4">
      <div className="text-xs text-ink-2">
        {title} ({short})
      </div>
      <div className="mt-1 text-3xl font-semibold tabular-nums">
        {score}
        <span className="text-base text-ink-3 font-normal"> / 6</span>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div
            key={n}
            className={`h-6 flex-1 rounded text-[10px] grid place-items-center ${n === score ? "bg-[#257de0] text-white font-medium" : n < score ? "bg-[#cfe2fa] text-ink-2" : "bg-[#f2f3f5] text-ink-3"}`}
          >
            {n}
          </div>
        ))}
      </div>
      <div className="text-xs text-ink-3 mt-2 tabular-nums">
        {raw} of {max} points
      </div>
    </div>
  );
}

function FlagCard({ raw, scaled, flag }: { raw: number; scaled: number; flag: boolean }) {
  return (
    <div className="rounded-lg border border-rule p-4">
      <div className="text-xs text-ink-2">New violent criminal activity (NVCA)</div>
      <div className="mt-1 flex items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-base font-semibold whitespace-nowrap ${flag ? "bg-ink text-white" : "bg-[#f2f3f5] text-ink"}`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            {flag ? <path d="M5 21V4h11l-2 4 2 4H5" strokeLinejoin="round" /> : <path d="M5 12l4 4 10-10" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
          Violence flag: {flag ? "Yes" : "No"}
        </span>
      </div>
      <div className="text-xs text-ink-3 mt-3 tabular-nums">
        {raw} of 7 points · scaled {scaled} (flag at 4 or more)
      </div>
    </div>
  );
}

function Breakdown({ result }: { result: PsaResult }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-ink-2 border-b border-rule">
            <th className="py-1.5 font-medium">Factor</th>
            <th className="py-1.5 font-medium">Answer</th>
            {OUTCOMES.map((o) => (
              <th key={o.id} className="py-1.5 font-medium text-right w-16" title={o.name}>
                {o.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.lines.map((l) => (
            <tr key={l.id} className="border-b border-rule">
              <td className="py-1.5 pr-3">{l.factor}</td>
              <td className="py-1.5 pr-3 text-ink-2">{l.response}</td>
              {OUTCOMES.map((o) => (
                <td key={o.id} className="py-1.5 text-right tabular-nums">
                  {l.points[o.id] === null ? (
                    <span className="text-ink-3">–</span>
                  ) : (
                    <span className={l.points[o.id] ? "font-semibold text-ink" : "text-ink-3"}>
                      {l.points[o.id]}
                      <span className="text-ink-3 font-normal">/{l.max[o.id]}</span>
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
          <tr className="font-semibold">
            <td className="py-1.5" colSpan={2}>
              Total points → scaled score
            </td>
            <td className="py-1.5 text-right tabular-nums">
              {result.raw.fta} → {result.scaled.fta}
            </td>
            <td className="py-1.5 text-right tabular-nums">
              {result.raw.nca} → {result.scaled.nca}
            </td>
            <td className="py-1.5 text-right tabular-nums whitespace-nowrap">
              {result.raw.nvca} → {result.violenceFlag ? "flag" : "no flag"}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function WhatIf({ inputs }: { inputs: PsaInputs }) {
  const rows = whatIf(inputs);
  return (
    <section className="bg-surface border border-rule rounded-xl p-5">
      <h2 className="text-lg font-semibold">What would change the scores?</h2>
      <p className="text-sm text-ink-2 mt-0.5">
        Each row changes one answer and keeps the rest. Answers that wouldn&apos;t move any score are left out.
      </p>
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left text-ink-2 border-b border-rule">
            <th className="py-1.5 font-medium">If…</th>
            <th className="py-1.5 font-medium text-right">FTA</th>
            <th className="py-1.5 font-medium text-right">NCA</th>
            <th className="py-1.5 font-medium text-right">Violence flag</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.change} className="border-b border-rule last:border-0">
              <td className="py-1.5">{r.change}</td>
              <Delta d={r.fta} to={r.result.scaled.fta} />
              <Delta d={r.nca} to={r.result.scaled.nca} />
              <td className="py-1.5 text-right">{r.flag === null ? <span className="text-ink-3">–</span> : r.flag ? "Raised" : "Removed"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Delta({ d, to }: { d: number; to: number }) {
  if (!d) return <td className="py-1.5 text-right text-ink-3">–</td>;
  return (
    <td className="py-1.5 text-right tabular-nums">
      <span className="font-medium">
        {d > 0 ? "▲ +" : "▼ −"}
        {Math.abs(d)}
      </span>{" "}
      <span className="text-ink-3">to {to}</span>
    </td>
  );
}

function Comparison({ a, b }: { a: PsaResult; b: PsaResult }) {
  const diffs = a.lines.map((l, i) => ({ l, m: b.lines[i] })).filter(({ l, m }) => l.response !== m.response);
  return (
    <section className="bg-surface border border-rule rounded-xl p-5">
      <h2 className="text-lg font-semibold">Profile A vs. Profile B</h2>
      <table className="mt-3 w-full text-sm max-w-md">
        <thead>
          <tr className="text-left text-ink-2 border-b border-rule">
            <th className="py-1.5 font-medium">Score</th>
            <th className="py-1.5 font-medium text-right">A</th>
            <th className="py-1.5 font-medium text-right">B</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-rule">
            <td className="py-1.5">FTA (1–6)</td>
            <td className="py-1.5 text-right tabular-nums">{a.scaled.fta}</td>
            <td className="py-1.5 text-right tabular-nums">{b.scaled.fta}</td>
          </tr>
          <tr className="border-b border-rule">
            <td className="py-1.5">NCA (1–6)</td>
            <td className="py-1.5 text-right tabular-nums">{a.scaled.nca}</td>
            <td className="py-1.5 text-right tabular-nums">{b.scaled.nca}</td>
          </tr>
          <tr>
            <td className="py-1.5">Violence flag</td>
            <td className="py-1.5 text-right">{a.violenceFlag ? "Yes" : "No"}</td>
            <td className="py-1.5 text-right">{b.violenceFlag ? "Yes" : "No"}</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-3 text-sm">
        {diffs.length ? (
          <>
            <div className="text-ink-2">Answers that differ:</div>
            <ul className="list-disc ml-5 mt-1">
              {diffs.map(({ l, m }) => (
                <li key={l.id}>
                  {l.factor}: A “{l.response}”, B “{m.response}”
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-ink-3">The profiles have the same answers. Change Profile B to compare.</p>
        )}
      </div>
    </section>
  );
}
