import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { sendMondayBriefing } from "@/lib/briefing.server";

/**
 * The Monday Briefing workflow's entry point, and the same path the admin Send now button uses
 * through a server function. Only an admin gets through.
 */
export const Route = createFileRoute("/api/monday-briefing")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user?.role !== "admin") {
          return Response.json({ ok: false, error: "Admin role required" }, { status: 403 });
        }
        const result = await sendMondayBriefing({
          base44: context.getBase44(),
          triggeredBy: `scheduled:${context.user.email || "admin"}`,
        });
        return Response.json(result);
      },
    },
  },
});