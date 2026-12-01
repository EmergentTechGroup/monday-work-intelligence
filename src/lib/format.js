export const fmtDateTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleString("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })} UTC`;
};

export const fmtDate = (value) => (value ? String(value).slice(0, 10) : "—");

export const todayUtc = () => new Date().toISOString().slice(0, 10);

export const isOverdue = (item, today = todayUtc()) =>
  Boolean(item?.due_date) && item.due_date < today && item.status !== "Done";

export const STATUS_DOT = {
  "In progress": "bg-blue-500",
  Blocked: "bg-red-500",
  Stuck: "bg-amber-500",
  Done: "bg-emerald-500",
  "Not started": "bg-slate-400",
};

export const STATUS_CHIP = {
  "In progress": "bg-blue-50 text-blue-700 border-blue-200",
  Blocked: "bg-red-50 text-red-700 border-red-200",
  Stuck: "bg-amber-50 text-amber-800 border-amber-200",
  Done: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Not started": "bg-slate-50 text-slate-600 border-slate-200",
};