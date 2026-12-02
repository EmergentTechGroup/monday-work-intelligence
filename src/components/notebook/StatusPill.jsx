import { cn } from "@/lib/utils";

const STYLES = {
  PASS: "border-emerald-200 bg-emerald-50 text-emerald-700",
  FAIL: "border-red-200 bg-red-50 text-red-700",
  BLOCKED: "border-amber-200 bg-amber-50 text-amber-800",
  "NOT RUN": "border-slate-200 bg-slate-50 text-slate-600",
  MOCKED: "border-purple-200 bg-purple-50 text-purple-700",
  "Available and verified": "border-emerald-200 bg-emerald-50 text-emerald-700",
  "Available but not yet verified": "border-amber-200 bg-amber-50 text-amber-800",
  "Requires my account or administrator action": "border-red-200 bg-red-50 text-red-700",
  "Not available in this environment": "border-slate-200 bg-slate-50 text-slate-600",
  "Unknown; needs investigation": "border-slate-200 bg-slate-50 text-slate-600",
};

const LABELS = {
  PASS: "Pass",
  FAIL: "Fail",
  BLOCKED: "Blocked",
  "NOT RUN": "Not run",
  MOCKED: "Mocked",
};

export default function StatusPill({ status }) {
  return (
    <span
      className={cn(
        "inline-block rounded-full border px-2 py-0.5 text-sm font-medium leading-5",
        STYLES[status] || STYLES["NOT RUN"],
      )}
    >
      {LABELS[status] || status}
    </span>
  );
}