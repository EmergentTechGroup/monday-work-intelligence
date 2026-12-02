import { cn } from "@/lib/utils";

const MAP = {
  live_tested: { label: "Live & tested", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  configured_untested: { label: "Configured, untested", className: "border-amber-200 bg-amber-50 text-amber-800" },
  mock: { label: "Mock — no external action", className: "border-amber-200 bg-amber-50 text-amber-800" },
  blocked: { label: "Blocked", className: "border-red-200 bg-red-50 text-red-700" },
  not_implemented: { label: "Not implemented", className: "border-slate-200 bg-slate-50 text-slate-600" },
};

export default function StateChip({ state }) {
  const entry = MAP[state] || MAP.not_implemented;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-sm font-medium", entry.className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {entry.label}
    </span>
  );
}