import { AlertTriangle, XCircle } from "lucide-react";
import { assessSync } from "@/lib/syncHealth";
import { cn } from "@/lib/utils";

const TONE = {
  critical: "border-red-200 bg-red-50 text-red-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
};

/**
 * Shows a notice when the newest sync runs failed, were blocked or partial, or are overdue.
 * Renders nothing while the sync is healthy. Read-only: it never starts a sync.
 */
export default function SyncAlert({ runs }) {
  const alert = assessSync(runs);
  if (!alert) return null;

  const Icon = alert.level === "critical" ? XCircle : AlertTriangle;
  return (
    <div
      role={alert.level === "critical" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-lg border px-4 py-3 text-sm", TONE[alert.level])}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-semibold">{alert.title}</p>
        <p className="mt-0.5 leading-relaxed">{alert.message}</p>
      </div>
    </div>
  );
}
