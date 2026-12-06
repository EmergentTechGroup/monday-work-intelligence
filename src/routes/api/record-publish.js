import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);
const displayName = (user) => String(user?.full_name || "").trim() || String(user?.email || "").trim();

/**
 * The Record Publish workflow's entry point. The publish trigger arrives as the workflow's
 * creator, so the admin check is what authorises it; anyone else gets 403.
 */
async function resolveActor({ asAdmin, publishedBy, caller }) {
  if (publishedBy) {
    const users = asList(await asAdmin.entities.User.list());
    const publisher = users.find((user) => user.id === publishedBy);
    if (displayName(publisher)) return displayName(publisher);
  }
  return displayName(caller) || "Base44";
}

export const Route = createFileRoute("/api/record-publish")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        if (context.user?.role !== "admin") {
          return Response.json({ ok: false, error: "Admin role required" }, { status: 403 });
        }

        const body = await request.json().catch(() => ({}));
        const occurredAt =
          typeof body?.published_at === "string" && !Number.isNaN(Date.parse(body.published_at))
            ? body.published_at
            : new Date().toISOString();

        const asAdmin = context.getBase44().asServiceRole;
        const actor = await resolveActor({ asAdmin, publishedBy: body?.published_by, caller: context.user });

        const event = await asAdmin.entities.DeploymentEvent.create({
          repo: "monday-work-wise",
          sha: `publish-${occurredAt}`,
          actor,
          message: "Published to production",
          received_at: new Date().toISOString(),
        });

        return Response.json({ ok: true, id: event.id, sha: event.sha, actor });
      },
    },
  },
});