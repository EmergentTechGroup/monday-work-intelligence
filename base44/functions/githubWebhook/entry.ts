import { createClientFromRequest } from "npm:@base44/sdk";

/**
 * Deploy notifications from the GitHub CI workflow.
 *
 * A backend function on purpose: this app is invite-only, so every /api/* route on the app host
 * answers 401 without a Base44 session, while a function's own URL (/functions/<name>) does not.
 * GitHub carries no app session either, so the shared secret in X-Webhook-Secret is the only gate:
 * a mismatch is 401, and an unset secret refuses the call entirely (503). The payload is four short
 * text fields; nothing else is accepted or stored.
 */
const clip = (value: unknown, max: number) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const sameSecret = (given: string, expected: string) => {
  if (!given || !expected || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i += 1) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
};

export default async function (req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ ok: false, error: "Use POST." }, { status: 405 });
  }

  const expected = Deno.env.get("GITHUB_WEBHOOK_SECRET") || "";
  if (!expected) {
    return Response.json(
      { ok: false, error: "GITHUB_WEBHOOK_SECRET is not configured on the server." },
      { status: 503 },
    );
  }
  if (!sameSecret(req.headers.get("x-webhook-secret") || "", expected)) {
    return Response.json({ ok: false, error: "Invalid webhook secret." }, { status: 401 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Body must be JSON." }, { status: 400 });
  }

  const repo = clip(body?.repo, 200);
  const sha = clip(body?.sha, 64);
  if (!repo || !sha) {
    return Response.json({ ok: false, error: "repo and sha are required." }, { status: 400 });
  }

  const base44 = createClientFromRequest(req);
  const event = await base44.asServiceRole.entities.DeploymentEvent.create({
    repo,
    sha,
    actor: clip(body?.actor, 120),
    message: clip(body?.message, 500),
    received_at: new Date().toISOString(),
  });

  return Response.json({ ok: true, id: event.id });
}