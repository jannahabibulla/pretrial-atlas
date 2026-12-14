"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAiEnabled } from "../AiStatus";
import type { ColumnProfile, Roles } from "@/lib/datasets/types";

/** Lets the user say which columns are the outcome, the groups to compare, dates and deadlines. */
export function RolesEditor({
  id,
  roles: initial,
  profile,
  note,
}: {
  id: string;
  roles: Roles;
  profile: ColumnProfile[];
  note?: string;
}) {
  const router = useRouter();
  const [roles, setRoles] = useState<Roles>(initial);
  const [busy, setBusy] = useState<"save" | "ai" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(!initial.outcome);
  const aiOff = useAiEnabled() === false;

  const cats = profile.filter(
    (c) => c.type === "category" || c.type === "boolean",
  );
  const dates = profile.filter((c) => c.type === "date");
  const nums = profile.filter((c) => c.type === "number");
  const outcomeCol = profile.find((c) => c.name === roles.outcome?.column);

  async function save() {
    setBusy("save");
    setError(null);
    const res = await fetch(`/api/datasets/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ roles }),
    });
    setBusy(null);
    if (!res.ok) return setError((await res.json()).error);
    router.refresh();
  }

  async function suggest() {
    setBusy("ai");
    setError(null);
    const res = await fetch(`/api/datasets/${id}/suggest`, { method: "POST" });
    const body = await res.json();
    setBusy(null);
    if (!res.ok) return setError(body.error);
    setRoles(body.roles);
    router.refresh();
  }

  const sel =
    "mt-1 block w-full border border-rule rounded-md px-2 py-1.5 bg-surface text-sm";
  const summary = [
    roles.outcome
      ? `Outcome: ${roles.outcome.label ?? `${roles.outcome.column} = ${roles.outcome.positive.join("/")}`}`
      : "No outcome set",
    roles.groups.length ? `Comparing by ${roles.groups.join(", ")}` : null,
    roles.control ? `holding ${roles.control} constant` : null,
    roles.duration
      ? `Deadline: ${roles.duration.label ?? "duration"} ≤ ${roles.duration.thresholdHours} h`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="bg-surface border border-rule rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">Analysis setup</h2>
          <p className="text-sm text-ink-2 mt-0.5">{summary}</p>
          {note && <p className="text-xs text-ink-3 mt-1 max-w-3xl">{note}</p>}
        </div>
        <div className="flex gap-2">
          {!aiOff && (
            <button
              onClick={suggest}
              disabled={!!busy}
              className="rounded-md border border-rule px-3 py-1.5 text-sm hover:border-ink-3 disabled:opacity-60"
            >
              {busy === "ai" ? "Asking AI…" : "Suggest with AI"}
            </button>
          )}
          <button
            onClick={() => setOpen((o) => !o)}
            className="rounded-md border border-rule px-3 py-1.5 text-sm hover:border-ink-3"
          >
            {open ? "Close" : "Edit"}
          </button>
        </div>
      </div>
      {error && <p className="text-sm text-[#a8302f] mt-2">{error}</p>}

      {open && (
        <div className="mt-4 pt-4 border-t border-rule grid md:grid-cols-2 gap-x-8 gap-y-4 text-sm">
          <div>
            <label className="block">
              <span className="text-ink-2">Outcome to compare</span>
              <select
                className={sel}
                value={roles.outcome?.column ?? ""}
                onChange={(e) => {
                  const col = profile.find((c) => c.name === e.target.value);
                  setRoles({
                    ...roles,
                    outcome: col
                      ? {
                          column: col.name,
                          positive: col.top ? [col.top[0].value] : [],
                        }
                      : null,
                  });
                }}
              >
                <option value="">—</option>
                {cats.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {outcomeCol?.top && (
              <fieldset className="mt-2">
                <legend className="text-xs text-ink-3">
                  Values that count as the outcome
                </legend>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                  {outcomeCol.top.map((t) => (
                    <label
                      key={t.value}
                      className="inline-flex items-center gap-1.5"
                    >
                      <input
                        type="checkbox"
                        checked={roles.outcome!.positive.includes(t.value)}
                        onChange={(e) =>
                          setRoles({
                            ...roles,
                            outcome: {
                              ...roles.outcome!,
                              positive: e.target.checked
                                ? [...roles.outcome!.positive, t.value]
                                : roles.outcome!.positive.filter(
                                    (v) => v !== t.value,
                                  ),
                            },
                          })
                        }
                      />
                      {t.value}{" "}
                      <span className="text-ink-3 tabular-nums">
                        ({t.count.toLocaleString()})
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {roles.outcome && (
              <label className="block mt-2">
                <span className="text-ink-2">Outcome label</span>
                <input
                  className={sel}
                  value={roles.outcome.label ?? ""}
                  placeholder="e.g. Detained pretrial"
                  onChange={(e) =>
                    setRoles({
                      ...roles,
                      outcome: {
                        ...roles.outcome!,
                        label: e.target.value || undefined,
                      },
                    })
                  }
                />
              </label>
            )}
          </div>

          <fieldset>
            <legend className="text-ink-2">Compare across (up to 4)</legend>
            <div className="grid grid-cols-2 gap-1 mt-1">
              {cats
                .filter((c) => c.name !== roles.outcome?.column)
                .map((c) => (
                  <label
                    key={c.name}
                    className="inline-flex items-center gap-1.5"
                  >
                    <input
                      type="checkbox"
                      checked={roles.groups.includes(c.name)}
                      disabled={
                        !roles.groups.includes(c.name) &&
                        roles.groups.length >= 4
                      }
                      onChange={(e) =>
                        setRoles({
                          ...roles,
                          groups: e.target.checked
                            ? [...roles.groups, c.name]
                            : roles.groups.filter((g) => g !== c.name),
                        })
                      }
                    />
                    {c.name} <span className="text-ink-3">({c.distinct})</span>
                  </label>
                ))}
            </div>
            <label className="block mt-3">
              <span className="text-ink-2">
                Hold constant (adjusted comparison)
              </span>
              <select
                className={sel}
                value={roles.control ?? ""}
                onChange={(e) =>
                  setRoles({ ...roles, control: e.target.value || null })
                }
              >
                <option value="">None</option>
                {cats.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <span className="text-xs text-ink-3">
                Usually charge severity, so groups are compared within the same
                charge level.
              </span>
            </label>
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-ink-2">Date for trends</span>
              <select
                className={sel}
                value={roles.date ?? ""}
                onChange={(e) =>
                  setRoles({ ...roles, date: e.target.value || null })
                }
              >
                <option value="">None</option>
                {dates.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-ink-2">Amount to compare</span>
              <select
                className={sel}
                value={roles.measure ?? ""}
                onChange={(e) =>
                  setRoles({ ...roles, measure: e.target.value || null })
                }
              >
                <option value="">None</option>
                {nums.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset>
            <legend className="text-ink-2">Statutory deadline check</legend>
            <div className="grid grid-cols-3 gap-2 mt-1">
              <select
                className={sel}
                value={roles.duration?.start ?? ""}
                onChange={(e) =>
                  setRoles({
                    ...roles,
                    duration: e.target.value
                      ? {
                          start: e.target.value,
                          end: roles.duration?.end ?? "",
                          thresholdHours: roles.duration?.thresholdHours ?? 48,
                          label: roles.duration?.label,
                        }
                      : null,
                  })
                }
                aria-label="Start time"
              >
                <option value="">Start…</option>
                {dates.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                className={sel}
                value={roles.duration?.end ?? ""}
                disabled={!roles.duration}
                onChange={(e) =>
                  setRoles({
                    ...roles,
                    duration: { ...roles.duration!, end: e.target.value },
                  })
                }
                aria-label="End time"
              >
                <option value="">End…</option>
                {dates.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1 mt-1">
                <input
                  type="number"
                  min={1}
                  className="w-16 border border-rule rounded-md px-2 py-1.5"
                  value={roles.duration?.thresholdHours ?? 48}
                  disabled={!roles.duration}
                  onChange={(e) =>
                    setRoles({
                      ...roles,
                      duration: {
                        ...roles.duration!,
                        thresholdHours: Number(e.target.value),
                      },
                    })
                  }
                  aria-label="Deadline in hours"
                />
                <span className="text-ink-3">hours</span>
              </label>
            </div>
            {roles.duration && (
              <input
                className={sel}
                placeholder="Label, e.g. Arrest to first appearance"
                value={roles.duration.label ?? ""}
                onChange={(e) =>
                  setRoles({
                    ...roles,
                    duration: {
                      ...roles.duration!,
                      label: e.target.value || undefined,
                    },
                  })
                }
              />
            )}
          </fieldset>

          <div className="md:col-span-2 flex justify-end">
            <button
              onClick={save}
              disabled={!!busy}
              className="rounded-md bg-accent text-white text-sm font-medium px-4 py-2 hover:bg-accent-ink disabled:opacity-60"
            >
              {busy === "save" ? "Recomputing…" : "Save and recompute"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
