import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { syncMondayBoards } from "@/lib/integrations.server";

/**
 * The scheduled workflow's entry point. Same read-only sync the admin button runs, but callable
 * without a browser: the scheduled step arrives as the workflow's creator, so the admin check below
 * is what actually authorises it. Anyone else gets 403.
 */
export const Route = createFileRoute("/api/sync-monday")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user?.role !== "admin") {
          return Response.json({ ok: false, error: "Admin role required" }, { status: 403 });
        }
        const run = await syncMondayBoards({
          asAdmin: context.getBase44().asServiceRole,
          triggeredBy: `scheduled:${context.user.email || "admin"}`,
        });
        return Response.json({
          ok: run.outcome === "success",
          outcome: run.outcome,
          inserted: run.inserted ?? 0,
          updated: run.updated ?? 0,
          skipped: run.skipped ?? 0,
          boards_processed: run.boards_processed ?? 0,
          error_category: run.error_category,
          error_summary: run.error_summary || "",
        });
      },
    },
  },
});