import { Link } from "@tanstack/react-router";
import { Copy, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import ItemDelivery from "@/components/items/ItemDelivery";
import { describeAttention, nudgeMessage } from "@/lib/attention";
import { STATUS_CHIP, fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const agentQuestion = (item) =>
  `What is happening with "${item.title}" on ${item.board_name || "its board"}, and why does it need attention?`;

const label = "text-xs uppercase tracking-wide text-muted-foreground";

export default function ItemPanel({ item, onClose }) {
  const { reasons } = item ? describeAttention(item) : { reasons: [] };
  const live = item?.data_source === "monday_live";

  const copyNudge = async () => {
    try {
      await navigator.clipboard.writeText(nudgeMessage(item, reasons));
      toast.success("Nudge copied to the clipboard.");
    } catch {
      toast.error("Copying is blocked in this browser.");
    }
  };

  return (
    <Sheet
      open={Boolean(item)}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        {item ? (
          <div className="pr-6">
            <SheetHeader>
              <SheetTitle className="text-lg leading-snug">{item.title}</SheetTitle>
              <SheetDescription>{item.board_name || "No board"}</SheetDescription>
            </SheetHeader>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className={label}>Status</dt>
                <dd className="mt-0.5">
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-xs",
                      STATUS_CHIP[item.status] || "border-border bg-muted text-muted-foreground",
                    )}
                  >
                    {item.status}
                  </span>
                </dd>
              </div>
              <div>
                <dt className={label}>Priority</dt>
                <dd className="mt-0.5">{item.priority || "—"}</dd>
              </div>
              <div>
                <dt className={label}>Owner</dt>
                <dd className="mt-0.5">{item.owner || "Unassigned"}</dd>
              </div>
              <div>
                <dt className={label}>Due</dt>
                <dd className="mt-0.5">{fmtDate(item.due_date)}</dd>
              </div>
              <div>
                <dt className={label}>Source</dt>
                <dd className="mt-0.5">
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-xs font-medium",
                      live
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-800",
                    )}
                  >
                    {live ? "Live" : "Sample"}
                  </span>
                </dd>
              </div>
            </dl>

            <section className="mt-5 border-t border-border pt-4">
              <h3 className="text-sm font-semibold">Why it needs attention</h3>
              {reasons.length ? (
                <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                  {reasons.map((reason) => (
                    <li key={reason.code}>{reason.sentence}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Nothing flagged on this item right now.</p>
              )}
            </section>

            <section className="mt-4 border-t border-border pt-4">
              <h3 className="text-sm font-semibold">Delivery</h3>
              <ItemDelivery item={item} />
              <p className="mt-2 text-xs text-muted-foreground">Matched by name in commit messages.</p>
            </section>

            <section className="mt-4 border-t border-border pt-4">
              <h3 className="text-sm font-semibold">Outside context</h3>
              <div className="mt-2 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
                Nothing here yet.
              </div>
            </section>

            <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
              <button
                onClick={copyNudge}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                <Copy className="h-3.5 w-3.5" /> Copy nudge
              </button>
              <Link
                to="/agent"
                search={{ q: agentQuestion(item) }}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-secondary"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Ask the agent about this item
              </Link>
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}