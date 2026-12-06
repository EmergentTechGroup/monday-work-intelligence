import { createClientFromRequest } from "npm:@base44/sdk";
import {
  extractTextMessages,
  maskNumber,
  outboundReady,
  sendWhatsAppReply,
  verifySignature,
} from "../../shared/whatsapp.js";
import { runWorkAgent } from "../../shared/workAgent.js";

/**
 * Meta WhatsApp Cloud API webhook.
 *
 * A backend function because this app is invite-only: /api/* answers 401 without a Base44 session,
 * and Meta cannot send one. The function's own URL (/functions/whatsappWebhook) is reachable
 * anonymously, so the platform-level checks here are the gate: GET echoes hub.challenge only for
 * the configured verify token, and POST is off (503, nothing processed) until WHATSAPP_APP_SECRET
 * is set, then requires a valid X-Hub-Signature-256. The reply is stored even when the outbound
 * credentials are missing, so nothing is lost.
 */
const readConfig = () => ({
  verifyToken: Deno.env.get("WHATSAPP_VERIFY_TOKEN") || "",
  appSecret: Deno.env.get("WHATSAPP_APP_SECRET") || "",
  accessToken: Deno.env.get("WHATSAPP_ACCESS_TOKEN") || "",
  phoneNumberId: Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") || "",
});

export default async function (req: Request): Promise<Response> {
  const config = readConfig();

  if (req.method === "GET") {
    const url = new URL(req.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge") || "";
    if (mode === "subscribe" && config.verifyToken && token === config.verifyToken) {
      return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
    }
    return Response.json({ ok: false, error: "Verification failed." }, { status: 403 });
  }

  if (req.method !== "POST") {
    return Response.json({ ok: false, error: "Use GET (verification) or POST (messages)." }, { status: 405 });
  }

  // Fail closed: without the app secret there is no way to prove the caller is Meta,
  // so the endpoint processes nothing instead of accepting unsigned bodies.
  if (!config.appSecret) {
    return Response.json(
      { ok: false, error: "This endpoint is off until WHATSAPP_APP_SECRET is set." },
      { status: 503 },
    );
  }

  const raw = await req.text();
  const valid = await verifySignature(config.appSecret, raw, req.headers.get("x-hub-signature-256"));
  if (!valid) {
    return Response.json({ ok: false, error: "Invalid signature." }, { status: 401 });
  }

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: true, processed: 0, note: "Body was not JSON; nothing stored." });
  }

  const messages = extractTextMessages(body);
  if (!messages.length) {
    return Response.json({ ok: true, processed: 0, note: "No text message in the payload." });
  }

  const base44 = createClientFromRequest(req);
  const stored = [];

  for (const message of messages) {
    // Meta retries a delivery until it gets a 200, so the same message id can arrive twice:
    // one row per message id keeps the store truthful.
    const existing = await base44.asServiceRole.entities.WhatsAppMessage.filter(
      { message_id: message.id },
      { limit: 1 },
    );
    const existingRows = Array.isArray(existing) ? existing : existing?.items || [];
    if (message.id && existingRows.length) continue;

    const answer = await runWorkAgent({ base44, question: message.text, privilegedRead: true });
    const reply = answer.answer || "";

    let status = "reply_not_sent: credentials not configured";
    if (outboundReady(config)) {
      try {
        const sent = await sendWhatsAppReply({ config, to: message.from, text: reply });
        status = sent.status;
      } catch (error: any) {
        status = `reply_failed: ${error?.name || "network"}`;
      }
    }

    const row = await base44.asServiceRole.entities.WhatsAppMessage.create({
      wa_from: maskNumber(message.from),
      inbound_text: message.text,
      agent_reply: reply.slice(0, 4000),
      status,
      received_at: new Date().toISOString(),
      message_id: message.id,
    });
    stored.push({ id: row.id, status });
  }

  return Response.json({ ok: true, processed: stored.length, messages: stored });
}