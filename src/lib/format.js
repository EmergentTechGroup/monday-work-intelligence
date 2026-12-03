export const fmtDateTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const day = d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const time = d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  });
  return `${day}, ${time} UTC`;
};

/** Due dates and day values read as "Wed, Dec 2". */
export const fmtDate = (value) => {
  if (!value) return "—";
  const d = new Date(`${String(value).slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
};

/** "just now", "12 minutes ago", "3 hours ago", "2 days ago". */
export const fmtRelative = (iso, now = Date.now()) => {
  if (!iso) return "—";
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "—";
  const minutes = Math.floor(Math.max(0, now - time) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

export const todayUtc = () => new Date().toISOString().slice(0, 10);

export const isOverdue = (item, today = todayUtc()) =>
  Boolean(item?.due_date) && item.due_date < today && item.status !== "Done";

/** One status palette for the whole app: Done green, In progress amber, Not started grey, Stuck orange, Blocked red. */
export const STATUS_DOT = {
  "In progress": "bg-amber-500",
  Blocked: "bg-red-500",
  Stuck: "bg-orange-500",
  Done: "bg-emerald-500",
  "Not started": "bg-slate-400",
};

export const STATUS_CHIP = {
  "In progress": "bg-amber-50 text-amber-800 border-amber-200",
  Blocked: "bg-red-50 text-red-700 border-red-200",
  Stuck: "bg-orange-50 text-orange-800 border-orange-200",
  Done: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Not started": "bg-slate-50 text-slate-700 border-slate-200",
};

/** Red chip used wherever an open item is past its due date. */
export const OVERDUE_CHIP = "bg-red-50 text-red-700 border-red-200";