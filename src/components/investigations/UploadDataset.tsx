"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ALL_STATES } from "@/lib/state-meta";

/** Upload a new dataset, or (with datasetId) a newer version of an existing one. */
export function UploadDataset({ datasetId }: { datasetId?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch(datasetId ? `/api/datasets/${datasetId}/versions` : "/api/datasets", {
        method: "POST",
        body: form,
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? res.statusText);
      if (datasetId) router.refresh();
      else router.push(`/investigations/${body.id}`);
      (e.target as HTMLFormElement).reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const input = "mt-1 block w-full border border-rule rounded-md px-2 py-1.5 bg-surface text-sm";
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-sm">
        <span className="text-ink-2">{datasetId ? "Newer extract (same columns)" : "Data file"}</span>
        <input name="file" type="file" required accept=".csv,.tsv,.txt,.xlsx" className={`${input} file:mr-3 file:border-0 file:bg-paper file:px-2 file:py-1 file:rounded`} />
        <span className="text-xs text-ink-3">CSV or Excel (.xlsx), one row per case, booking or decision. Up to 50 MB.</span>
      </label>
      {datasetId ? (
        <label className="block text-sm">
          <span className="text-ink-2">Note (optional)</span>
          <input name="note" placeholder="e.g. Q3 2026 extract from the county jail" className={input} />
        </label>
      ) : (
        <>
          <label className="block text-sm">
            <span className="text-ink-2">Name</span>
            <input name="name" placeholder="e.g. County jail bookings 2022–2025" className={input} />
          </label>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-ink-2">Source organization</span>
              <input name="organization" placeholder="e.g. Camden County Jail" className={input} />
            </label>
            <label className="block text-sm">
              <span className="text-ink-2">State (for legal context)</span>
              <select name="state" defaultValue="" className={input}>
                <option value="">—</option>
                {ALL_STATES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-ink-2">Description</span>
            <textarea name="description" rows={2} placeholder="What the records are, how they were obtained, date range" className={`${input} resize-none`} />
          </label>
        </>
      )}
      <button
        disabled={busy}
        className="rounded-md bg-accent text-white text-sm font-medium px-4 py-2 hover:bg-accent-ink disabled:opacity-60"
      >
        {busy ? "Uploading…" : datasetId ? "Upload new version" : "Upload and start investigation"}
      </button>
      {error && <p className="text-sm text-[#a8302f]">{error}</p>}
    </form>
  );
}
