import { cn } from "@/lib/utils";

export default function StatCard({ label, value, hint, tone = "default", icon: Icon }) {
  const tones = {
    default: "text-primary",
    ink: "text-foreground",
    warn: "text-amber-600",
    danger: "text-red-600",
    good: "text-emerald-600",
  };
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        {Icon ? <Icon className="h-4 w-4 text-muted-foreground" /> : null}
      </div>
      <p className={cn("mt-2 text-2xl font-semibold tabular-nums", tones[tone])}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}