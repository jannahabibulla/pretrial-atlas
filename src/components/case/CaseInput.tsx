"use client";
import { useState } from "react";
import { detect, type Suggestion } from "@/lib/case/detect";
import { extractText } from "@/lib/case/extract";
import { CHARGE_TAGS, type CaseFacts, type ChargeTag, withTags } from "@/lib/case/types";
import type { PsaInputs } from "@/lib/psa";

export function CaseInput({
  value: c,
  onChange,
  states,
}: {
  value: CaseFacts;
  onChange: (c: CaseFacts) => void;
  states: { code: string; name: string }[];
}) {
  const setPsa = <K extends keyof PsaInputs>(k: K, v: PsaInputs[K]) => onChange({ ...c, psa: { ...c.psa, [k]: v } });
  const toggleTag = (t: ChargeTag, on: boolean) => onChange(withTags(c, on ? [...c.tags, t] : c.tags.filter((x) => x !== t)));

  return (
    <div className="space-y-5 text-sm">
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="font-medium">Case reference</span>
          <input
            value={c.reference}
            onChange={(e) => onChange({ ...c, reference: e.target.value.slice(0, 60) })}
            placeholder="e.g. Case 1 (no names)"
            className="mt-1 block w-full border border-rule rounded-md px-2 py-1.5 bg-surface"
          />
        </label>
        <label className="block">
          <span className="font-medium">Your state</span>
          <select
            value={c.homeState}
            onChange={(e) => onChange({ ...c, homeState: e.target.value })}
            className="mt-1 block w-full border border-rule rounded-md px-2 py-1.5 bg-surface"
          >
            {states.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Upload onApply={(fs) => onChange(fs.reduce((acc, f) => f(acc), c))} />

      <Group title="Most serious charge">
        <label className="block">
          <span>Charge as written</span>
          <input
            value={c.charge}
            onChange={(e) => onChange({ ...c, charge: e.target.value.slice(0, 200) })}
            placeholder="e.g. KRS 508.025 Assault 3rd degree"
            className="mt-1 block w-full border border-rule rounded-md px-2 py-1.5 bg-surface"
          />
        </label>
        <Segmented
          label="Level"
          value={c.level}
          options={[
            ["felony", "Felony"],
            ["misdemeanor", "Misdemeanor"],
          ]}
          onChange={(v) => onChange({ ...c, level: v as CaseFacts["level"] })}
        />
        <div>
          <div className="mb-1">What the charge involves (tick all that apply)</div>
          <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5">
            {(Object.keys(CHARGE_TAGS) as ChargeTag[]).map((t) => (
              <Check key={t} label={CHARGE_TAGS[t]} checked={c.tags.includes(t)} onChange={(v) => toggleTag(t, v)} />
            ))}
          </div>
        </div>
      </Group>

      <Group title="The person">
        <label className="block">
          <span>Age at arrest</span>
          <input
            type="number"
            min={14}
            max={99}
            value={c.psa.age}
            onChange={(e) => setPsa("age", Math.max(14, Math.min(99, Number(e.target.value) || 0)))}
            className="mt-1 block w-24 border border-rule rounded-md px-2 py-1.5 bg-surface tabular-nums"
          />
        </label>
        <Check label="On pretrial release for another case when arrested (pending charge)" checked={c.psa.pendingCharge} onChange={(v) => setPsa("pendingCharge", v)} />
        <Check label="On probation or parole when arrested" checked={c.onProbationOrParole} onChange={(v) => onChange({ ...c, onProbationOrParole: v })} />
      </Group>

      <Group title="Record">
        <Check label="Prior misdemeanor conviction" checked={c.psa.priorMisdemeanor} onChange={(v) => setPsa("priorMisdemeanor", v)} />
        <Check label="Prior felony conviction" checked={c.psa.priorFelony} onChange={(v) => setPsa("priorFelony", v)} />
        <Segmented
          label="Prior violent convictions"
          value={c.psa.priorViolent}
          options={[
            [0, "None"],
            [1, "1 or 2"],
            [3, "3 or more"],
          ]}
          onChange={(v) => setPsa("priorViolent", v as PsaInputs["priorViolent"])}
        />
        <Check label="Prior sentence to jail or prison" checked={c.psa.priorIncarceration} onChange={(v) => setPsa("priorIncarceration", v)} />
        <Segmented
          label="Missed court dates in the past 2 years"
          value={c.psa.ftaRecent}
          options={[
            [0, "None"],
            [1, "Just 1"],
            [2, "2 or more"],
          ]}
          onChange={(v) => setPsa("ftaRecent", v as PsaInputs["ftaRecent"])}
        />
        <Check label="Missed court date more than 2 years ago" checked={c.psa.ftaOld} onChange={(v) => setPsa("ftaOld", v)} />
      </Group>
    </div>
  );
}

function Upload({ onApply }: { onApply: (fs: ((c: CaseFacts) => CaseFacts)[]) => void }) {
  const [files, setFiles] = useState<{ name: string; text: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [used, setUsed] = useState<Set<string>>(new Set());
  const [showText, setShowText] = useState(false);

  async function read(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    setError(null);
    try {
      const read = await Promise.all([...list].map(async (f) => ({ name: f.name, text: await extractText(f) })));
      setFiles((prev) => [...prev, ...read]);
      if (read.every((r) => !r.text.trim())) setError("No text found. Scanned images can't be read; type the facts in below.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const all = files.map((f) => f.text).join("\n\n");
  const suggestions: Suggestion[] = all ? detect(all) : [];
  const use = (list: Suggestion[]) => {
    onApply(list.map((s) => s.apply));
    setUsed((u) => new Set([...u, ...list.map((s) => s.id)]));
  };

  return (
    <div className="rounded-lg border border-dashed border-ink-3 p-4">
      <div className="font-medium">Case documents (optional)</div>
      <p className="text-xs text-ink-2 mt-0.5">
        Add the citation, complaint, criminal history or pretrial report (PDF, Word or text). Files are read inside your
        browser and are never uploaded or saved. Remove names you don&apos;t need.
      </p>
      <input
        type="file"
        multiple
        accept=".pdf,.docx,.txt,.md,application/pdf,text/plain"
        onChange={(e) => {
          void read(e.target.files);
          e.target.value = "";
        }}
        className="mt-2 block text-xs file:mr-2 file:rounded-md file:border file:border-rule file:bg-surface file:px-2.5 file:py-1"
      />
      {busy && <p className="text-xs text-ink-2 mt-2">Reading…</p>}
      {error && <p className="text-xs text-[#a8302f] mt-2">{error}</p>}
      {files.length > 0 && (
        <div className="mt-3">
          <div className="flex items-center gap-2 text-xs text-ink-2">
            <span>{files.map((f) => f.name).join(", ")}</span>
            <button className="underline" onClick={() => setShowText((v) => !v)}>
              {showText ? "Hide text" : "Show text"}
            </button>
            <button
              className="underline ml-auto"
              onClick={() => {
                setFiles([]);
                setUsed(new Set());
              }}
            >
              Clear files
            </button>
          </div>
          {showText && <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap text-xs bg-[#f6f7f8] rounded-md p-2">{all}</pre>}
          <div className="mt-3">
            <div className="flex items-center">
              <div className="text-xs font-medium">
                Facts found ({suggestions.length}). Check each one against the document before using it.
              </div>
              {suggestions.length > 1 && (
                <button className="ml-auto text-xs underline" onClick={() => use(suggestions.filter((s) => !used.has(s.id)))}>
                  Use all
                </button>
              )}
            </div>
            {suggestions.length === 0 && <p className="text-xs text-ink-3 mt-1">Nothing recognised. Fill in the form below.</p>}
            <ul className="mt-1 space-y-1.5">
              {suggestions.map((s) => (
                <li key={s.id} className="rounded-md border border-rule p-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-xs">{s.label}</span>
                    <button
                      onClick={() => use([s])}
                      disabled={used.has(s.id)}
                      className="ml-auto rounded border border-rule px-2 py-0.5 text-xs hover:border-ink-3 disabled:opacity-50"
                    >
                      {used.has(s.id) ? "Used" : "Use"}
                    </button>
                  </div>
                  <div className="text-xs text-ink-3 mt-0.5">“{s.evidence}”</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2.5 border-t border-rule pt-3">
      <legend className="text-xs uppercase tracking-wide text-ink-3 pr-2">{title}</legend>
      {children}
    </fieldset>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 accent-[#257de0]" />
      <span>{label}</span>
    </label>
  );
}

function Segmented<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div>
      <div>{label}</div>
      <div className="mt-1 inline-flex rounded-md border border-rule overflow-hidden" role="radiogroup" aria-label={label}>
        {options.map(([v, text]) => (
          <button
            key={String(v)}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={`px-2.5 py-1 text-xs border-r border-rule last:border-r-0 ${value === v ? "bg-ink text-white" : "hover:bg-[#f2f3f5]"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
