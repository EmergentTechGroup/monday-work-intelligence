import { createClientFromRequest } from "npm:@base44/sdk";

/**
 * Ends a Tavus video conversation the caller started. Signed-in only, and only for the caller's
 * own conversation: the stored session row is the check, so one person can never end another's
 * call. The key stays on the server and the provider's raw body is never returned.
 */
export default async function (req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ ok: false, error: "Use POST." }, { status: 405 });
  }

  const base44 = createClientFromRequest(req);
  let user;
  try {
    user = await base44.auth.me();
  } catch {
    return Response.json({ ok: false, error: "Sign in to end a video call." }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const conversationId = typeof body?.conversation_id === "string" ? body.conversation_id.trim() : "";
  if (!conversationId || conversationId.length > 200) {
    return Response.json({ ok: false, error: "A conversation id is required." }, { status: 400 });
  }

  const apiKey = Deno.env.get("TAVUS_API_KEY") || "";
  if (!apiKey) {
    return Response.json({ ok: false, error: "The video assistant is not configured yet." }, { status: 503 });
  }

  const asAdmin = base44.asServiceRole;
  const owned = await asAdmin.entities.AvatarSession.filter({
    user_id: user.id,
    conversation_id: conversationId,
  });
  if (!(owned?.length ?? 0)) {
    return Response.json({ ok: false, error: "That video call is not yours to end." }, { status: 403 });
  }

  try {
    const response = await fetch(`https://tavusapi.com/v2/conversations/${encodeURIComponent(conversationId)}/end`, {
      method: "POST",
      headers: { accept: "application/json", "x-api-key": apiKey },
    });

    if (owned[0].id) {
      await asAdmin.entities.AvatarSession.update(owned[0].id, { ended_at: new Date().toISOString() });
    }

    if (!response.ok && response.status !== 404) {
      return Response.json(
        { ok: false, error: "The call could not be ended cleanly. Close the window to leave it." },
        { status: 502 },
      );
    }
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json(
      { ok: false, error: "The video assistant could not be reached. Close the window to leave the call." },
      { status: 502 },
    );
  }
}