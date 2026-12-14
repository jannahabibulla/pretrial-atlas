"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function RunMonitorButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function run() {
    setBusy(true);
    setMsg("Checking every source… this can take a minute.");
    try {
      const res = await fetch("/api/monitor", {
        method: "POST",
        body: JSON.stringify({}),
      });
      const r = await res.json();
      if (!res.ok) throw new Error(r.error ?? res.statusText);
      setMsg(
        `Checked ${r.checked} sources · ${r.changed.length} changed · ${r.newDocuments.length} new documents · ` +
          `${r.extracted} extracted · ${r.errors.length} unreachable`,
      );
      startTransition(() => router.refresh());
    } catch (e) {
      setMsg(`Run failed: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start sm:items-end gap-1">
      <button
        onClick={run}
        disabled={busy}
        className="rounded-md bg-accent text-white text-sm font-medium px-4 py-2 hover:bg-accent-ink disabled:opacity-60"
      >
        {busy ? "Checking…" : "Check all sources now"}
      </button>
      {msg && (
        <div className="text-xs text-ink-2" role="status">
          {msg}
        </div>
      )}
    </div>
  );
}

export function ReviewButtons({
  id,
  dismissOnly = false,
}: {
  id: string;
  dismissOnly?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function set(status: "approved" | "rejected") {
    setBusy(true);
    await fetch("/api/extracted", {
      method: "POST",
      body: JSON.stringify({ id, status }),
    });
    setBusy(false);
    router.refresh();
  }
  return (
    <div className="flex gap-2 shrink-0">
      {!dismissOnly && (
        <button
          disabled={busy}
          onClick={() => set("approved")}
          className="rounded-md bg-accent text-white text-xs font-medium px-3 py-1.5 disabled:opacity-60"
        >
          Approve figures
        </button>
      )}
      <button
        disabled={busy}
        onClick={() => set("rejected")}
        className="rounded-md border border-rule text-xs px-3 py-1.5 disabled:opacity-60"
      >
        {dismissOnly ? "Dismiss" : "Reject"}
      </button>
    </div>
  );
}
