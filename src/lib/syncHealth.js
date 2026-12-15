// Reads the newest SyncRun rows (newest first) and says whether the sync needs attention.
// Dependency-free so Node can test it. Returns null when everything is healthy.
const clip = (value, max) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

export function assessSync(runs, now = Date.now(), staleMinutes = 45) {
  const list = Array.isArray(runs) ? runs : [];
  const latest = list[0];
  if (!latest) return null;

  const at = Date.parse(latest.finished_at || latest.started_at || "");
  const minutesAgo = Number.isNaN(at) ? null : Math.max(0, Math.round((now - at) / 60000));
  const detail = clip(latest.error_summary, 160);
  const withDetail = (text) => (detail ? `${text} ${detail}` : text);

  if (latest.outcome === "failed") {
    let consecutiveFailures = 0;
    for (const run of list) {
      if (run.outcome !== "failed") break;
      consecutiveFailures += 1;
    }
    return {
      level: "critical",
      title: "The last Monday.com sync failed",
      message: withDetail(
        consecutiveFailures > 1
          ? `${consecutiveFailures} syncs in a row have failed, so the data on this page may be out of date.`
          : "The data on this page may be out of date.",
      ),
      consecutiveFailures,
    };
  }

  if (latest.outcome === "partial" || latest.outcome === "blocked") {
    return {
      level: "warning",
      title: latest.outcome === "blocked" ? "The last Monday.com sync was blocked" : "The last Monday.com sync was only partly done",
      message: withDetail("Some data on this page may be out of date."),
      consecutiveFailures: 0,
    };
  }

  if (minutesAgo !== null && minutesAgo > staleMinutes) {
    return {
      level: "warning",
      title: "The Monday.com sync is behind",
      message: `The last sync ran ${minutesAgo} minutes ago, so the data on this page may be out of date.`,
      consecutiveFailures: 0,
    };
  }

  return null;
}
