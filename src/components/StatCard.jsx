import { cn } from "@/lib/utils";

export default function StatCard({ label, value, hint, tone = "default", icon: Icon }) {
  const tones = {
    default: "text-primary",
    ink: "text-foreground",
    warn: "text-amber-700",
    danger: "text-red-700",
    good: "text-emerald-700",
  };
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        {Icon ? <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /> : null}
      </div>
      <p className={cn("mt-2 text-2xl font-semibold tabular-nums", tones[tone])}>{value}</p>
      {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}