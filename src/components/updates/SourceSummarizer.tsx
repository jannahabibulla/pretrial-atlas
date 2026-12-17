"use client";
import { useState } from "react";
import { extractText } from "@/lib/case/extract";
import { summarize, summaryMarkdown, type Summary } from "@/lib/summarize";
import { DownloadPdfButton } from "../DownloadPdfButton";
import { STATIC_SITE } from "@/lib/site";

type Mode = "link" | "file" | "text";

export function SourceSummarizer() {
  const [mode, setMode] = useState<Mode>(STATIC_SITE ? "file" : "link");
  const [url, setUrl] = useState("");
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ summary: Summary; link?: string } | null>(null);

  async function run(fn: () => Promise<{ text: string; title?: string; link?: string }>) {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const { text, title, link } = await fn();
      if (!text.trim()) throw new Error("No readable text was found. Scanned images can't be read.");
      setResult({ summary: summarize(text, title), link });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const fromLink = () =>
    run(async () => {
      const res = await fetch("/api/fetch-source", { method: "POST", body: JSON.stringify({ url }) });
      const type = res.headers.get("content-type") ?? "";
      if (type.includes("json")) {
        const j = await res.json();
        if (!res.ok || j.error) throw new Error(j.error ?? "The page couldn't be loaded.");
        return { text: j.text, title: j.title, link: j.finalUrl };
      }
      const finalUrl = res.headers.get("x-final-url") ?? url;
      const name = decodeURIComponent(new URL(finalUrl).pathname.split("/").pop() || "document");
      const file = new File([await res.blob()], name, { type });
      return { text: await extractText(file), title: name.replace(/\.(pdf|docx?|txt)$/i, "").replace(/[-_]+/g, " "), link: finalUrl };
    });

  return (
    <div>
      <div className="inline-flex rounded-lg border border-rule p-0.5 bg-paper text-sm" role="tablist">
        {(
          [
            ["link", "Web link"],
            ["file", "Upload a file"],
            ["text", "Paste text"],
          ] as [Mode, string][]
        )
          .filter(([m]) => !(STATIC_SITE && m === "link")).map(([m, label]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`px-3 py-1.5 rounded-md ${mode === m ? "bg-surface shadow-sm font-medium" : "text-ink-2 hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-3">
        {mode === "link" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fromLink();
            }}
            className="flex gap-2"
          >
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://… report, article or court page"
              aria-label="Web address to summarize"
              className="flex-1 min-w-0 border border-rule rounded-md px-3 py-2 text-sm bg-surface"
            />
            <button
              disabled={busy || !url.trim()}
              className="rounded-md bg-accent text-white text-sm font-medium px-4 hover:bg-accent-ink disabled:opacity-50"
            >
              Summarize
            </button>
          </form>
        )}
        {mode === "file" && (
          <input
            type="file"
            accept=".pdf,.docx,.txt,.md,application/pdf,text/plain"
            aria-label="File to summarize"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void run(async () => ({ text: await extractText(f), title: f.name.replace(/\.(pdf|docx?|txt|md)$/i, "") }));
            }}
            className="block text-sm file:mr-3 file:rounded-md file:border file:border-rule file:bg-surface file:px-3 file:py-1.5"
          />
        )}
        {mode === "text" && (
          <div>
            <textarea
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              rows={6}
              aria-label="Text to summarize"
              placeholder="Paste the text of a report, article or order"
              className="w-full border border-rule rounded-md px-3 py-2 text-sm bg-surface"
            />
            <button
              disabled={busy || !pasted.trim()}
              onClick={() => void run(async () => ({ text: pasted }))}
              className="mt-2 rounded-md bg-accent text-white text-sm font-medium px-4 py-2 hover:bg-accent-ink disabled:opacity-50"
            >
              Summarize
            </button>
          </div>
        )}
        <p className="text-xs text-ink-3 mt-2">
          {mode === "link" ? "The page is fetched once and not stored." : "Read in your browser; nothing is uploaded or saved."} Works
          without AI: key points and figures are quoted straight from the source.
        </p>
      </div>

      {busy && <p className="mt-4 text-sm text-ink-2">Reading and summarizing…</p>}
      {error && <p className="mt-4 text-sm text-[#a8302f]">{error}</p>}
      {result && <SummaryView s={result.summary} link={result.link} />}
    </div>
  );
}

function SummaryView({ s, link }: { s: Summary; link?: string }) {
  return (
    <div className="mt-5 border-t border-rule pt-4">
      <div className="space-y-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold break-words">
            {link ? (
              <a href={link} target="_blank" rel="noreferrer" className="hover:underline">
                {s.title}
              </a>
            ) : (
              s.title
            )}
          </h3>
          <p className="text-sm text-ink-2 mt-1">{s.overview}</p>
        </div>
        <DownloadPdfButton
          label="Download summary (PDF)"
          report={() => ({ title: "Source Summary", subtitle: s.title, markdown: summaryMarkdown(s, link) })}
        />
      </div>
      {(s.topics.length > 0 || s.states.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {s.topics.slice(0, 6).map((t) => (
            <span key={t.id} className="rounded-full bg-accent/10 text-accent-ink px-2.5 py-0.5 text-xs">
              {t.label} · {t.mentions}
            </span>
          ))}
          {s.states.map((st) => (
            <span key={st.code} className="rounded-full border border-rule px-2.5 py-0.5 text-xs text-ink-2">
              {st.name}
            </span>
          ))}
        </div>
      )}
      {s.keyPoints.length > 0 ? (
        <>
          <h4 className="mt-4 text-sm font-semibold">Key points</h4>
          <ul className="mt-1.5 space-y-2 text-sm">
            {s.keyPoints.map((k) => (
              <li key={k} className="border-l-2 border-accent/40 pl-3 text-ink-2">
                {k}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-4 text-sm text-ink-3">No sentences with clear pretrial content were found.</p>
      )}
      {s.figures.length > 0 && (
        <>
          <h4 className="mt-4 text-sm font-semibold">Figures mentioned</h4>
          <table className="mt-1.5 w-full text-sm">
            <tbody>
              {s.figures.map((f) => (
                <tr key={f.value} className="border-b border-rule last:border-0 align-top">
                  <td className="py-1.5 pr-3 font-semibold tabular-nums whitespace-nowrap">{f.value}</td>
                  <td className="py-1.5 text-ink-2">{f.context}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
