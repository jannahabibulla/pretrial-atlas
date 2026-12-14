"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { feature } from "topojson-client";
import { geoPath } from "d3-geo";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, Geometry } from "geojson";
import topology from "us-atlas/states-albers-10m.json";
import { STATES_BY_FIPS } from "@/lib/state-meta";
import { FRAMEWORK_COLORS, FRAMEWORK_LABELS, FRAMEWORK_ORDER, type Framework } from "@/lib/types";

export interface StateSummary {
  code: string;
  name: string;
  framework: Framework | null;
  frameworkSummary: string | null;
  metricCount: number;
  headline: { label: string; value: string; year: number } | null;
  sourceCount: number;
  lastChanged: string | null;
  pendingReview: number;
}

const topo = topology as unknown as Topology<{ states: GeometryCollection<{ name: string }> }>;
const shapes = (feature(topo, topo.objects.states) as unknown as { features: Feature<Geometry, { name: string }>[] })
  .features.filter((f) => STATES_BY_FIPS[String(f.id)]);
const path = geoPath();

// Zoom: the map is drawn in a 975 × 610 box; a view is a scale k plus an offset (x, y) in that box.
const W = 975;
const H = 610;
const MAX_ZOOM = 8;
type View = { k: number; x: number; y: number };
const HOME: View = { k: 1, x: 0, y: 0 };

/** Keeps the map covering the frame so it can't be dragged out of sight. */
function clampView(v: View): View {
  const k = Math.min(MAX_ZOOM, Math.max(1, v.k));
  return { k, x: Math.min(0, Math.max(W - W * k, v.x)), y: Math.min(0, Math.max(H - H * k, v.y)) };
}

/** Zooms by a factor around a point (in map units), keeping that point still. */
function zoomAround(v: View, factor: number, px: number, py: number): View {
  const k = Math.min(MAX_ZOOM, Math.max(1, v.k * factor));
  const r = k / v.k;
  return clampView({ k, x: px - (px - v.x) * r, y: py - (py - v.y) * r });
}

export function USMap({ states }: { states: StateSummary[] }) {
  const router = useRouter();
  const byCode = useMemo(() => new Map(states.map((s) => [s.code, s])), [states]);
  const [selected, setSelected] = useState<string>("NJ");
  const [hover, setHover] = useState<{ code: string; x: number; y: number } | null>(null);
  const sel = byCode.get(selected);

  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>(HOME);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; sx: number; sy: number; start: View; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  /** Converts a screen point to map units. */
  const toMap = useCallback((clientX: number, clientY: number) => {
    const box = svgRef.current!.getBoundingClientRect();
    return { x: ((clientX - box.left) / box.width) * W, y: ((clientY - box.top) / box.height) * H, scale: W / box.width };
  }, []);

  // Ctrl/⌘ + scroll (or a trackpad pinch) zooms; plain scrolling still scrolls the page.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const p = toMap(e.clientX, e.clientY);
      setView((v) => zoomAround(v, Math.exp(-e.deltaY * 0.01), p.x, p.y));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [toMap]);

  function zoomBy(factor: number) {
    setView((v) => zoomAround(v, factor, W / 2, H / 2));
  }

  function zoomToState(code: string) {
    const f = shapes.find((s) => STATES_BY_FIPS[String(s.id)].code === code);
    if (!f) return;
    const [[x0, y0], [x1, y1]] = path.bounds(f);
    const k = Math.min(MAX_ZOOM, 0.6 / Math.max((x1 - x0) / W, (y1 - y0) / H));
    setView(clampView({ k, x: W / 2 - ((x0 + x1) / 2) * k, y: H / 2 - ((y0 + y1) / 2) * k }));
  }

  const zoomed = view.k > 1.001;

  const counts = FRAMEWORK_ORDER.map((f) => ({ f, n: states.filter((s) => s.framework === f).length }));
  const missing = states.filter((s) => !s.framework).length;

  return (
    <div className="grid lg:grid-cols-[1fr_360px] gap-6">
      <section className="bg-surface border border-rule rounded-xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-2 mb-3" aria-label="Legend">
          <span className="font-medium text-ink">Pretrial release framework</span>
          {counts.map(({ f, n }) => (
            <span key={f} className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm" style={{ background: FRAMEWORK_COLORS[f] }} />
              {FRAMEWORK_LABELS[f]} <span className="text-ink-3 tabular-nums">({n})</span>
            </span>
          ))}
          {missing > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[var(--no-data)]" />
              Not yet researched <span className="text-ink-3">({missing})</span>
            </span>
          )}
        </div>

        <div className="relative">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className={`w-full h-auto touch-none select-none ${zoomed ? (dragging ? "cursor-grabbing" : "cursor-grab") : ""}`}
            role="group"
            aria-label="Map of U.S. states"
            onPointerDown={(e) => {
              if (!zoomed || e.button !== 0) return;
              drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, start: view, moved: false };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== e.pointerId) return;
              const dx = e.clientX - d.sx;
              const dy = e.clientY - d.sy;
              if (!d.moved && Math.hypot(dx, dy) < 4) return;
              if (!d.moved) {
                d.moved = true;
                setDragging(true);
                setHover(null);
                e.currentTarget.setPointerCapture(e.pointerId);
              }
              const scale = toMap(0, 0).scale;
              setView(clampView({ ...d.start, x: d.start.x + dx * scale, y: d.start.y + dy * scale }));
            }}
            onPointerUp={() => {
              // A drag shouldn't also count as a click on the state under the pointer.
              suppressClick.current = !!drag.current?.moved;
              drag.current = null;
              setDragging(false);
            }}
            onPointerCancel={() => {
              drag.current = null;
              setDragging(false);
            }}
          >
            <g
              transform={`translate(${view.x} ${view.y}) scale(${view.k})`}
              style={{ transition: dragging ? "none" : "transform 250ms ease-out" }}
            >
            {shapes.map((f) => {
              const meta = STATES_BY_FIPS[String(f.id)];
              const s = byCode.get(meta.code);
              const fill = s?.framework ? FRAMEWORK_COLORS[s.framework] : "var(--no-data)";
              const isSel = selected === meta.code;
              return (
                <path
                  key={meta.code}
                  d={path(f) ?? undefined}
                  fill={fill}
                  stroke={isSel ? "#191919" : "#ffffff"}
                  strokeWidth={isSel ? 2.5 : 1}
                  vectorEffect="non-scaling-stroke"
                  className="cursor-pointer transition-opacity hover:opacity-80 outline-none"
                  tabIndex={0}
                  role="button"
                  aria-label={`${meta.name}: ${s?.framework ? FRAMEWORK_LABELS[s.framework] : "not yet researched"}`}
                  aria-pressed={isSel}
                  onClick={() => {
                    if (suppressClick.current) {
                      suppressClick.current = false;
                      return;
                    }
                    setSelected(meta.code);
                  }}
                  onDoubleClick={() => router.push(`/states/${meta.code}`)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") router.push(`/states/${meta.code}`);
                    if (e.key === " ") {
                      e.preventDefault();
                      setSelected(meta.code);
                    }
                  }}
                  onFocus={(e) => {
                    // Select on keyboard focus (Tab) only; a mouse press focuses too, and that may be the start of a drag.
                    if (e.currentTarget.matches(":focus-visible")) setSelected(meta.code);
                  }}
                  onMouseMove={(e) => {
                    const box = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                    setHover({ code: meta.code, x: e.clientX - box.left, y: e.clientY - box.top });
                  }}
                  onMouseLeave={() => setHover(null)}
                />
              );
            })}
            {/* draw the selected outline on top */}
            {shapes
              .filter((f) => STATES_BY_FIPS[String(f.id)].code === selected)
              .map((f) => (
                <path
                  key="sel"
                  d={path(f) ?? undefined}
                  fill="none"
                  stroke="#191919"
                  strokeWidth={2.5}
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />
              ))}
            </g>
          </svg>
          <div className="absolute top-2 right-2 flex flex-col rounded-md border border-rule bg-surface shadow-sm overflow-hidden text-ink">
            <button
              type="button"
              onClick={() => zoomBy(1.6)}
              disabled={view.k >= MAX_ZOOM}
              className="w-9 h-9 text-lg leading-none hover:bg-[#f2f3f5] disabled:opacity-40"
              aria-label="Zoom in"
              title="Zoom in"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => zoomBy(1 / 1.6)}
              disabled={!zoomed}
              className="w-9 h-9 text-lg leading-none border-t border-rule hover:bg-[#f2f3f5] disabled:opacity-40"
              aria-label="Zoom out"
              title="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => setView(HOME)}
              disabled={!zoomed}
              className="w-9 h-9 border-t border-rule hover:bg-[#f2f3f5] disabled:opacity-40 flex items-center justify-center"
              aria-label="Reset zoom"
              title="Show the whole country"
            >
              <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" />
              </svg>
            </button>
          </div>
          {hover && byCode.get(hover.code) && (
            <div
              className="pointer-events-none absolute z-10 bg-ink text-white text-xs rounded-md px-2.5 py-1.5 shadow-lg"
              style={{ left: hover.x + 14, top: hover.y + 14 }}
            >
              <div className="font-medium">{byCode.get(hover.code)!.name}</div>
              <div className="opacity-80">
                {byCode.get(hover.code)!.framework
                  ? FRAMEWORK_LABELS[byCode.get(hover.code)!.framework!]
                  : "Not yet researched"}
              </div>
            </div>
          )}
        </div>
        <p className="text-xs text-ink-3 mt-2">
          Click a state to preview it · double-click or press Enter to open its full page · zoom with the + and −
          buttons, or hold Ctrl/⌘ and scroll{zoomed ? " · drag to move around" : ""}.
          {sel && (
            <>
              {" "}
              <button type="button" onClick={() => zoomToState(sel.code)} className="text-accent hover:underline">
                Zoom to {sel.name}
              </button>
            </>
          )}
        </p>
      </section>

      <aside className="bg-surface border border-rule rounded-xl p-6 flex flex-col gap-4" aria-live="polite">
        <label className="text-xs text-ink-2">
          Jump to a state
          <select
            className="mt-1 block w-full border border-rule rounded-md px-2 py-1.5 bg-surface text-sm text-ink"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {[...states]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
          </select>
        </label>
        {sel && <StatePreview s={sel} />}
      </aside>
    </div>
  );
}

function StatePreview({ s }: { s: StateSummary }) {
  return (
    <>
      <div>
        <h2 className="text-2xl font-semibold">{s.name}</h2>
        {s.framework ? (
          <span className="inline-flex items-center gap-1.5 text-xs mt-1 text-ink-2">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: FRAMEWORK_COLORS[s.framework] }} />
            {FRAMEWORK_LABELS[s.framework]}
          </span>
        ) : (
          <span className="text-xs text-ink-3">Legal research pending</span>
        )}
      </div>
      {s.frameworkSummary && <p className="text-sm leading-relaxed text-ink-2">{s.frameworkSummary}</p>}

      {s.headline ? (
        <div className="border-t border-rule pt-4">
          <div className="text-xs text-ink-2">
            {s.headline.label} · {s.headline.year}
          </div>
          <div className="text-3xl font-semibold tabular-nums mt-0.5">{s.headline.value}</div>
          <div className="text-xs text-ink-3 mt-1">
            {s.metricCount} verified figure{s.metricCount === 1 ? "" : "s"} from official reports
          </div>
        </div>
      ) : (
        <div className="border-t border-rule pt-4 text-sm text-ink-2">
          No verified statewide pretrial figures loaded yet. The monitor is watching {s.sourceCount} official source
          {s.sourceCount === 1 ? "" : "s"}.
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 text-xs border-t border-rule pt-4">
        <div>
          <dt className="text-ink-3">Sources monitored</dt>
          <dd className="text-ink font-medium tabular-nums">{s.sourceCount}</dd>
        </div>
        <div>
          <dt className="text-ink-3">Last source change</dt>
          <dd className="text-ink font-medium">{s.lastChanged ? new Date(s.lastChanged).toLocaleDateString() : "—"}</dd>
        </div>
        {s.pendingReview > 0 && (
          <div className="col-span-2 bg-warn-bg text-warn-ink rounded-md px-2.5 py-1.5">
            {s.pendingReview} newly detected report{s.pendingReview === 1 ? "" : "s"} awaiting review
          </div>
        )}
      </dl>

      <Link
        href={`/states/${s.code}`}
        className="mt-auto inline-flex justify-center rounded-md bg-accent text-white text-sm font-medium px-4 py-2 hover:bg-accent-ink"
      >
        Open {s.name} statutes &amp; data →
      </Link>
    </>
  );
}
