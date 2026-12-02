import { createFileRoute } from "@tanstack/react-router";
import { secrets } from "base44:runtime";

/**
 * Deploy notifications from the GitHub CI workflow. GitHub carries no app session, so the
 * shared secret in the X-Webhook-Secret header is the only gate: a mismatch is 401, and an
 * unset secret refuses the call entirely (503) rather than accepting anything. The payload
 * is four short text fields; nothing else is accepted or stored.
 */
const clip = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

const sameSecret = (given, expected) => {
  if (!given || !expected || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i += 1) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
};

export const Route = createFileRoute("/api/github-webhook")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        const expected = secrets.get("GITHUB_WEBHOOK_SECRET");
        if (!expected) {
          return Response.json(
            { ok: false, error: "GITHUB_WEBHOOK_SECRET is not configured on the server." },
            { status: 503 },
          );
        }
        if (!sameSecret(request.headers.get("x-webhook-secret") || "", expected)) {
          return Response.json({ ok: false, error: "Invalid webhook secret." }, { status: 401 });
        }

        let body;
        try {
          body = await request.json();
        } catch {
          return Response.json({ ok: false, error: "Body must be JSON." }, { status: 400 });
        }

        const repo = clip(body?.repo, 200);
        const sha = clip(body?.sha, 64);
        if (!repo || !sha) {
          return Response.json({ ok: false, error: "repo and sha are required." }, { status: 400 });
        }

        const event = await context.getBase44().asServiceRole.entities.DeploymentEvent.create({
          repo,
          sha,
          actor: clip(body?.actor, 120),
          message: clip(body?.message, 500),
          received_at: new Date().toISOString(),
        });

        return Response.json({ ok: true, id: event.id });
      },
    },
  },
});