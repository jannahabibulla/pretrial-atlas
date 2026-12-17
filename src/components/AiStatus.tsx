"use client";
import { useEffect, useState } from "react";
import { STATIC_SITE } from "@/lib/site";

let statusPromise: Promise<boolean> | null = null;

/** null while loading, then whether the server has a Claude key. */
export function useAiEnabled(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    statusPromise ??= STATIC_SITE
      ? Promise.resolve(false)
      : fetch("/api/ai-status")
      .then((r) => r.json())
      .then((b: { enabled: boolean }) => b.enabled)
      .catch(() => true);
    let live = true;
    statusPromise.then((v) => live && setEnabled(v));
    return () => {
      live = false;
    };
  }, []);
  return enabled;
}

export function AiOffNotice({ feature, className = "" }: { feature: string; className?: string }) {
  return (
    <div role="status" className={`rounded-xl border border-rule bg-[#f6f7f9] px-4 py-3 text-sm text-ink-2 ${className}`}>
      <p className="font-medium text-ink">{feature} is turned off</p>
      <p className="mt-0.5">
        This feature uses AI, which needs a Claude API key that isn&apos;t set up. Everything else on the site, including
        the map, state pages, charts, data analysis and PDF downloads, still works.
      </p>
    </div>
  );
}
