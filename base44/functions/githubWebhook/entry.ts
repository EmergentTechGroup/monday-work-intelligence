import { createClientFromRequest } from "npm:@base44/sdk";
import { secrets } from "base44:runtime";
import { pickCanonicalDelivery } from "../../shared/deliveries.js";

/**
 * Deploy notifications from the GitHub CI workflow.
 *
 * A backend function on purpose: this app is invite-only, so every /api/* route on the app host
 * answers 401 without a Base44 session, while a function's own URL (/functions/<name>) does not.
 * GitHub carries no app session either, so authentication is GitHub's own scheme: the
 * X-Hub-Signature-256 header must be the HMAC-SHA256 of the exact raw body, keyed with
 * GITHUB_WEBHOOK_SECRET. An unset secret refuses the call entirely (503), a missing or wrong
 * signature is 401. The payload is four short text fields; nothing else is accepted or stored.
 *
 * X-GitHub-Delivery is the delivery id, stored on the row: a delivery that already has a row is
 * answered with 200 and duplicate:true instead of writing a second one. The platform has no unique
 * constraint, so after writing its row the function reads every row for that delivery id again and
 * keeps the canonical one (earliest created_date, then smallest id, see shared/deliveries.js): a
 * request whose row is not the canonical one answers duplicate:true with the canonical id. Rows are
 * never deleted; the Operations list shows only the canonical row per delivery.
 */
const clip = (value: unknown, max: number) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const toHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

/** sha256=<hex> over the exact raw body, the way GitHub signs a delivery. */
async function signBody(secret: string, rawBody: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  return `sha256=${toHex(mac)}`;
}

/** Length-independent, constant-time comparison of the two digests. */
const sameDigest = (given: string, expected: string) => {
  if (!given || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
};

export default async function (req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ ok: false, error: "Use POST." }, { status: 405 });
  }

  const expected = secrets.get("GITHUB_WEBHOOK_SECRET") || "";
  if (!expected) {
    return Response.json(
      { ok: false, error: "GITHUB_WEBHOOK_SECRET is not configured on the server." },
      { status: 503 },
    );
  }

  const raw = await req.text();
  const signature = req.headers.get("x-hub-signature-256") || "";
  const wanted = await signBody(expected, raw);
  if (!sameDigest(signature, wanted)) {
    return Response.json({ ok: false, error: "Invalid signature." }, { status: 401 });
  }

  const deliveryId = clip(req.headers.get("x-github-delivery"), 100);
  if (!deliveryId) {
    return Response.json({ ok: false, error: "X-GitHub-Delivery header is required." }, { status: 400 });
  }

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, error: "Body must be JSON." }, { status: 400 });
  }

  const repo = clip(body?.repo, 200);
  const sha = clip(body?.sha, 64);
  if (!repo || !sha) {
    return Response.json({ ok: false, error: "repo and sha are required." }, { status: 400 });
  }

  const base44 = createClientFromRequest(req);
  const asAdmin = base44.asServiceRole;

  // One row per delivery: GitHub retries a failed delivery, and a retry must not double-count.
  const existing = await asAdmin.entities.DeploymentEvent.filter({ delivery_id: deliveryId }, { limit: 1 });
  const existingRows = Array.isArray(existing) ? existing : existing?.items || [];
  if (existingRows.length) {
    return Response.json({ ok: true, duplicate: true, id: existingRows[0].id });
  }

  const event = await asAdmin.entities.DeploymentEvent.create({
    delivery_id: deliveryId,
    repo,
    sha,
    actor: clip(body?.actor, 120),
    message: clip(body?.message, 500),
    received_at: new Date().toISOString(),
  });

  // Two concurrent deliveries can both pass the check above. Re-read and let every reader agree on one row.
  try {
    const after = await asAdmin.entities.DeploymentEvent.filter({ delivery_id: deliveryId }, { limit: 20 });
    const rows = Array.isArray(after) ? after : after?.items || [];
    const canonical = pickCanonicalDelivery(rows);
    if (canonical && canonical.id !== event.id) {
      return Response.json({ ok: true, duplicate: true, id: canonical.id });
    }
  } catch {
    // The row is already stored; a failed re-read must not turn a stored delivery into an error.
  }

  return Response.json({ ok: true, duplicate: false, id: event.id });
}