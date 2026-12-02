import { createFileRoute } from "@tanstack/react-router";
import { runWorkAgent } from "@/lib/workAgent.server";
import {
  extractTextMessages,
  maskNumber,
  outboundReady,
  readWhatsAppConfig,
  sendWhatsAppReply,
  verifySignature,
} from "@/lib/whatsapp.server";

/**
 * Meta WhatsApp Cloud API webhook. Public by necessity: Meta carries no app session.
 * GET is the one-time verification handshake, POST is an inbound message. The signature is
 * checked against WHATSAPP_APP_SECRET when that secret exists, and the reply is stored even
 * when the outbound credentials are missing, so nothing is lost silently.
 */
export const Route = createFileRoute("/api/whatsapp-webhook")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const config = readWhatsAppConfig();
        const mode = url.searchParams.get("hub.mode");
        const token = url.searchParams.get("hub.verify_token");
        const challenge = url.searchParams.get("hub.challenge") || "";
        if (mode === "subscribe" && config.verifyToken && token === config.verifyToken) {
          return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
        }
        return Response.json({ ok: false, error: "Verification failed." }, { status: 403 });
      },

      POST: async ({ request, context }) => {
        const config = readWhatsAppConfig();
        const raw = await request.text();

        if (config.appSecret) {
          const valid = await verifySignature(config.appSecret, raw, request.headers.get("x-hub-signature-256"));
          if (!valid) {
            return Response.json({ ok: false, error: "Invalid signature." }, { status: 401 });
          }
        }

        let body;
        try {
          body = JSON.parse(raw);
        } catch {
          return Response.json({ ok: true, processed: 0, note: "Body was not JSON; nothing stored." });
        }

        const messages = extractTextMessages(body);
        if (!messages.length) {
          return Response.json({ ok: true, processed: 0, note: "No text message in the payload." });
        }

        const base44 = context.getBase44();
        const stored = [];

        for (const message of messages) {
          const answer = await runWorkAgent({ base44, question: message.text, privilegedRead: true });
          const reply = answer.answer || "";

          let status = "reply_not_sent: credentials not configured";
          if (outboundReady(config)) {
            try {
              const sent = await sendWhatsAppReply({ config, to: message.from, text: reply });
              status = sent.status;
            } catch (error) {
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
      },
    },
  },
});