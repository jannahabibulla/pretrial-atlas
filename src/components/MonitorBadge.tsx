import type { SourceCheck } from "@/lib/types";

export function MonitorBadge({ check }: { check?: SourceCheck }) {
  if (!check) return <span className="text-xs text-ink-3 shrink-0">Not checked yet</span>;
  const label = {
    ok: "Unchanged",
    changed: "Updated",
    new: "Baseline recorded",
    error: "Unreachable",
  }[check.status];
  const tone =
    check.status === "error"
      ? "text-[#a8302f]"
      : check.status === "changed"
        ? "text-accent"
        : "text-ink-2";
  return (
    <div className="text-xs text-right shrink-0">
      <div className={`font-medium ${tone}`}>
        {check.status === "error" ? "⚠ " : check.status === "changed" ? "● " : ""}
        {label}
      </div>
      <div className="text-ink-3">checked {new Date(check.lastChecked).toLocaleString()}</div>
      {check.newDocuments.length > 0 && (
        <div className="text-accent">{check.newDocuments.length} new document(s)</div>
      )}
    </div>
  );
}
