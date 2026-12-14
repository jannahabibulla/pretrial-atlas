"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Markdown } from "../Markdown";
import { DownloadPdfButton } from "../DownloadPdfButton";
import { AiOffNotice, useAiEnabled } from "../AiStatus";
import { buildInvestigationReport } from "@/lib/datasets/report";
import type { Analysis, DatasetMeta } from "@/lib/datasets/types";

export function FindingsPanel({
  meta,
  analysis,
}: {
  meta: DatasetMeta;
  analysis: Analysis;
}) {
  const router = useRouter();
  const [text, setText] = useState(meta.findings?.text ?? "");
  const [busy, setBusy] = useState(false);
  const aiOff = useAiEnabled() === false;
  const stale = meta.findings && meta.findings.version !== analysis.version;

  async function generate() {
    setBusy(true);
    setText("");
    try {
      const res = await fetch(`/api/datasets/${meta.id}/findings`, {
        method: "POST",
      });
      if (!res.ok || !res.body)
        throw new Error(
          (await res.json().catch(() => ({}))).error ?? res.statusText,
        );
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setText(acc);
      }
      router.refresh();
    } catch (e) {
      setText(`**Error:** ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-surface border border-rule rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">AI findings</h2>
          <p className="text-sm text-ink-2 mt-0.5 max-w-2xl">
            A draft written from the aggregate results on this page: patterns,
            possible disparities, deadline compliance, and next steps. Review it
            before relying on it.
          </p>
          {meta.findings && !busy && (
            <p className="text-xs text-ink-3 mt-1">
              Drafted {new Date(meta.findings.generatedAt).toLocaleString()} for
              version {meta.findings.version}
              {stale && (
                <span className="text-warn-ink">
                  {" "}
                  · a newer version has been uploaded since
                </span>
              )}
            </p>
          )}
        </div>
        <div className="flex gap-2 items-start">
          {!aiOff && (
            <button
              onClick={generate}
              disabled={busy || !analysis.overall}
              className="rounded-md bg-accent text-white text-sm font-medium px-4 py-2 hover:bg-accent-ink disabled:opacity-60"
              title={analysis.overall ? undefined : "Set an outcome first"}
            >
              {busy
                ? "Analyzing…"
                : text
                  ? "Redraft findings"
                  : "Draft findings"}
            </button>
          )}
          <DownloadPdfButton
            label="Investigation report (PDF)"
            report={() =>
              buildInvestigationReport(
                meta,
                analysis,
                busy ? null : text || null,
              )
            }
          />
        </div>
      </div>
      {aiOff && !text && <AiOffNotice feature="Drafting AI findings" className="mt-4" />}
      {text ? (
        <div className="mt-4 pt-4 border-t border-rule">
          <Markdown text={text} />
        </div>
      ) : busy ? (
        <p className="mt-4 text-sm text-ink-3 animate-pulse">
          Reading the results…
        </p>
      ) : null}
    </section>
  );
}
