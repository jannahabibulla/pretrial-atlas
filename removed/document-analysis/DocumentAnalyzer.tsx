"use client";
import { useRef, useState } from "react";
import { ALL_STATES } from "@/lib/state-meta";
import { Markdown } from "./Markdown";
import { DownloadPdfButton } from "./DownloadPdfButton";
import { AiOffNotice, useAiEnabled } from "./AiStatus";

export function DocumentAnalyzer({ initialState }: { initialState?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState(initialState ?? "NJ");
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const aiOff = useAiEnabled() === false;

  async function analyze(e: React.FormEvent) {
    e.preventDefault();
    if (!file || busy || aiOff) return;
    setBusy(true);
    setResult("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("state", state);
    fd.append("question", question);
    try {
      const res = await fetch("/api/analyze", { method: "POST", body: fd });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setResult(acc);
      }
    } catch (err) {
      setResult(`**Error:** ${err instanceof Error ? err.message : err}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
      <form
        onSubmit={analyze}
        className="bg-surface border border-rule rounded-xl p-5 space-y-4 lg:sticky lg:top-4"
      >
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center text-sm transition-colors ${
            drag
              ? "border-accent bg-[#eef5fe]"
              : "border-rule hover:border-ink-3"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md,application/pdf,text/plain"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          {file ? (
            <>
              <div className="font-medium text-ink break-all">{file.name}</div>
              <div className="text-xs text-ink-3 mt-1">
                {(file.size / 1024).toFixed(0)} KB · click to replace
              </div>
            </>
          ) : (
            <>
              <div className="font-medium text-ink">
                Drop a case document here
              </div>
              <div className="text-xs text-ink-3 mt-1">
                PDF, Word (.docx) or text · up to 30 MB
              </div>
            </>
          )}
        </div>

        <label className="block text-sm">
          <span className="text-ink-2">Evaluate under the law of</span>
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="mt-1 block w-full border border-rule rounded-md px-2 py-1.5 bg-surface"
          >
            {ALL_STATES.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="text-ink-2">Question (optional)</span>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            rows={3}
            placeholder="e.g. Was the detention hearing held within the statutory deadline?"
            className="mt-1 block w-full border border-rule rounded-md px-2 py-1.5 bg-surface resize-none"
          />
        </label>

        <button
          type="submit"
          disabled={!file || busy || aiOff}
          className="w-full rounded-md bg-accent text-white text-sm font-medium px-4 py-2 hover:bg-accent-ink disabled:opacity-50"
        >
          {busy ? "Analyzing…" : "Analyze document"}
        </button>
        <p className="text-xs text-ink-3 leading-relaxed">
          The document is sent to Claude for this analysis and is not stored by
          Pretrial Atlas. Remove sensitive personal information you don&apos;t
          need analyzed.
        </p>
      </form>

      <section
        className="bg-surface border border-rule rounded-xl p-6 min-h-80"
        aria-live="polite"
      >
        {aiOff ? (
          <AiOffNotice feature="Document analysis" />
        ) : result ? (
          <>
            <Markdown text={result} />
            {!busy && file && (
              <div className="mt-4 pt-4 border-t border-rule">
                <DownloadPdfButton
                  label="Download analysis as PDF"
                  report={() => ({
                    title: "Pretrial Document Analysis",
                    subtitle: `${file.name}, evaluated under ${ALL_STATES.find((x) => x.code === state)?.name} law`,
                    markdown:
                      (question ? `**Question.** ${question}\n\n` : "") +
                      result,
                  })}
                />
              </div>
            )}
          </>
        ) : busy ? (
          <div className="text-sm text-ink-3 animate-pulse">
            Reading the document against {state} law…
          </div>
        ) : (
          <div className="text-sm text-ink-2 leading-relaxed">
            <p className="font-medium text-ink">What you&apos;ll get</p>
            <ul className="list-disc ml-5 mt-2 space-y-1">
              <li>
                What the document is and its pretrial posture (charges, release
                decision, conditions)
              </li>
              <li>
                How each point fits the state&apos;s constitutional provision,
                statutes and court rules
              </li>
              <li>
                Whether deadlines such as detention-hearing timelines appear to
                be met
              </li>
              <li>
                Where the case sits against the state&apos;s verified statistics
              </li>
              <li>Open questions and issues worth checking</li>
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
