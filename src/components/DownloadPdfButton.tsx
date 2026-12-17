"use client";
import { sitePath } from "@/lib/site";
import { useState } from "react";
import type { CitationRegistry } from "@/lib/citations";

export interface PdfReport {
  title: string;
  subtitle?: string;
  markdown: string;
  /** Extra references (e.g. an uploaded data set), keyed by the link target used in the markdown. */
  extraRefs?: CitationRegistry;
}

let registryCache: Promise<CitationRegistry> | null = null;
const loadRegistry = () =>
  (registryCache ??= fetch(sitePath("/api/citations"))
    .then((r) => r.json())
    .catch(() => {
      registryCache = null;
      return {};
    }));

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "report";

/** Generates an APA-styled PDF of a report in the browser and downloads it. */
export function DownloadPdfButton({
  report,
  label = "Download PDF",
  className,
}: {
  report: PdfReport | (() => PdfReport);
  label?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const r = typeof report === "function" ? report() : report;
      const [{ renderReportPdf }, registry] = await Promise.all([import("@/lib/pdf/render"), loadRegistry()]);
      const blob = await renderReportPdf({ ...r, registry: { ...registry, ...r.extraRefs } });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug(r.title)}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className={
          className ??
          "inline-flex items-center gap-1.5 rounded-md border border-rule bg-surface px-3 py-1.5 text-sm hover:border-ink-3 disabled:opacity-60"
        }
        title="PDF with APA-style references"
      >
        <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 3v12m0 0l-5-5m5 5l5-5M4 21h16" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {busy ? "Preparing PDF…" : label}
      </button>
      {error && <span className="text-xs text-[#a8302f] mt-1">PDF failed: {error}</span>}
    </span>
  );
}
