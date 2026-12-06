import { createClientFromRequest } from "npm:@base44/sdk";
import { buildAvatarContext } from "../../shared/workAgent.js";

/**
 * Starts a Tavus video conversation with the Work Intelligence Assistant.
 *
 * Signed-in callers only. The key lives in the server-side secret TAVUS_API_KEY and never leaves
 * this function; the browser receives exactly the call link and its conversation id. The context
 * sentence is built from the same headline and top five items the Today page renders, so the
 * avatar answers from the same numbers, and one person gets one session per minute.
 */
const REPLICAS_URL = "https://tavusapi.com/v2/replicas?replica_type=system";
const CONVERSATIONS_URL = "https://tavusapi.com/v2/conversations";
const GREETING = "Hi, I'm the Work Intelligence Assistant. Ask me what needs attention this week.";
const RATE_LIMIT_MS = 60_000;

/** Plain sentences for the page; the provider's raw body is never returned or logged. */
function friendly(status: number, body: string) {
  const text = String(body || "").toLowerCase();
  if (status === 402 || text.includes("minute") || text.includes("quota") || text.includes("credit")) {
    return "The video assistant's free minutes are used up right now. The text and voice assistants still work.";
  }
  if (status === 401 || status === 403) return "The video assistant is not available right now: its key was refused.";
  if (status === 429) return "The video assistant is busy. Try again in a moment.";
  if (status >= 500) return "The video assistant could not start. Try again shortly.";
  return "The video assistant could not start. Try again.";
}

export default async function (req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ ok: false, error: "Use POST." }, { status: 405 });
  }

  const base44 = createClientFromRequest(req);
  let user;
  try {
    user = await base44.auth.me();
  } catch {
    return Response.json({ ok: false, error: "Sign in to start a video call." }, { status: 401 });
  }

  const apiKey = Deno.env.get("TAVUS_API_KEY") || "";
  if (!apiKey) {
    return Response.json({ ok: false, error: "The video assistant is not configured yet." }, { status: 503 });
  }

  const asAdmin = base44.asServiceRole;

  // One session per person per minute.
  const since = new Date(Date.now() - RATE_LIMIT_MS).toISOString();
  const recent = await asAdmin.entities.AvatarSession.filter({ user_id: user.id, started_at: { $gte: since } });
  if ((recent?.length ?? 0) > 0) {
    return Response.json(
      { ok: false, error: "You started a video call less than a minute ago. Try again in a minute." },
      { status: 429 },
    );
  }

  // Same records and same rule the Today page uses.
  const page = await asAdmin.entities.WorkItem.list({ limit: 500, sort: "due_date" });
  const items = Array.isArray(page) ? page : page?.items || [];
  const context = buildAvatarContext(items);

  const headers = { "content-type": "application/json", accept: "application/json", "x-api-key": apiKey };

  try {
    const replicaResponse = await fetch(REPLICAS_URL, { headers });
    if (!replicaResponse.ok) {
      return Response.json(
        { ok: false, error: friendly(replicaResponse.status, await replicaResponse.text().catch(() => "")) },
        { status: 502 },
      );
    }
    const replicaBody = await replicaResponse.json();
    const replicas = Array.isArray(replicaBody?.data)
      ? replicaBody.data
      : Array.isArray(replicaBody)
        ? replicaBody
        : [];
    const replica = replicas.find((entry: { status?: string }) => entry?.status === "completed");
    if (!replica?.replica_id) {
      return Response.json(
        { ok: false, error: "No video replica is available right now. Try again later." },
        { status: 502 },
      );
    }

    const conversationResponse = await fetch(CONVERSATIONS_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({
        replica_id: replica.replica_id,
        conversation_name: "Work Intelligence",
        conversational_context: context,
        custom_greeting: GREETING,
        properties: { max_call_duration: 300, participant_left_timeout: 10, participant_absent_timeout: 60 },
      }),
    });
    if (!conversationResponse.ok) {
      return Response.json(
        { ok: false, error: friendly(conversationResponse.status, await conversationResponse.text().catch(() => "")) },
        { status: 502 },
      );
    }

    const conversation = await conversationResponse.json();
    if (!conversation?.conversation_url || !conversation?.conversation_id) {
      return Response.json({ ok: false, error: "The video assistant returned no call link. Try again." }, { status: 502 });
    }

    await asAdmin.entities.AvatarSession.create({
      user_id: user.id,
      conversation_id: conversation.conversation_id,
      started_at: new Date().toISOString(),
    });

    // Only these two fields leave the function: never the key, never the raw provider response.
    return Response.json(
      { ok: true, conversation_url: conversation.conversation_url, conversation_id: conversation.conversation_id },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return Response.json({ ok: false, error: "The video assistant could not be reached. Try again." }, { status: 502 });
  }
}