import { Radio } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The data-provenance badge. It only ever states live Monday.com data, and it renders a skeleton
 * until the board rows have loaded, so no sample label flashes on a page while it reads.
 */
export default function SourceBadge({ mode = "live", loading = false, className, detail }) {
  if (loading) {
    return (
      <span
        className={cn("inline-block h-6 w-32 animate-pulse rounded-full bg-muted", className)}
        aria-hidden="true"
      />
    );
  }

  if (mode !== "live") return null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-sm font-semibold text-emerald-700",
        className,
      )}
    >
      <Radio className="h-3.5 w-3.5" />
      Live Monday.com data
      {detail ? <span className="font-normal text-current">· {detail}</span> : null}
    </span>
  );
}