import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

/**
 * The Morning Brief workflow's entry point. Only an admin gets through; the summary and the
 * speech are built by the createMorningBrief backend function, which replays today's saved
 * audio instead of generating it again.
 */
export const Route = createFileRoute("/api/morning-brief")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user?.role !== "admin") {
          return Response.json({ ok: false, error: "Admin role required" }, { status: 403 });
        }
        const response = await context.getBase44().functions.invoke("createMorningBrief", {});
        return Response.json(response?.data ?? response);
      },
    },
  },
});