// Starts the court-website monitor on a timer when MONITOR_INTERVAL_HOURS is set.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const hours = Number(process.env.MONITOR_INTERVAL_HOURS);
  if (!hours || hours <= 0) return;
  const { runMonitor } = await import("./lib/monitor");
  const tick = () =>
    runMonitor({ extract: process.env.MONITOR_EXTRACT !== "false" })
      .then((r) => console.log(`[monitor] checked ${r.checked}, changed ${r.changed.length}, errors ${r.errors.length}`))
      .catch((e) => console.error("[monitor] run failed", e));
  setTimeout(tick, 10_000);
  setInterval(tick, hours * 3_600_000);
}
