import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

/**
 * The Risk Radar Snapshot workflow's entry point, and the same path the admin Refresh now
 * button reaches through a server function. Only an admin gets through; the scoring itself
 * lives in the buildRiskSnapshot backend function.
 */
export const Route = createFileRoute("/api/risk-snapshot")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user?.role !== "admin") {
          return Response.json({ ok: false, error: "Admin role required" }, { status: 403 });
        }
        const response = await context.getBase44().functions.invoke("buildRiskSnapshot", {});
        return Response.json(response?.data ?? response);
      },
    },
  },
});