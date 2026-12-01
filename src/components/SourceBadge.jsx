import { Database, Radio } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The single, unmissable data-provenance badge. Every data surface renders it.
 * "demo" = synthetic records seeded in this app; "live" = last successful Monday.com sync.
 */
export default function SourceBadge({ mode = "demo", className, detail }) {
  const live = mode === "live";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-wide",
        live
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-amber-200 bg-amber-50 text-amber-800",
        className,
      )}
    >
      {live ? <Radio className="h-3.5 w-3.5" /> : <Database className="h-3.5 w-3.5" />}
      {live ? "Live Monday.com data" : "Sample data"}
      {detail ? <span className="font-normal normal-case tracking-normal text-current/70">· {detail}</span> : null}
    </span>
  );
}