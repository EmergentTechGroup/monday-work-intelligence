// Server-only helpers for the WhatsApp Cloud API channel: configuration flags, sender
// masking, the HMAC signature Meta uses, payload parsing and the outbound send.
import { secrets } from "base44:runtime";

const GRAPH_VERSION = "v21.0";

export const readWhatsAppConfig = () => ({
  verifyToken: secrets.get("WHATSAPP_VERIFY_TOKEN") || "",
  appSecret: secrets.get("WHATSAPP_APP_SECRET") || "",
  accessToken: secrets.get("WHATSAPP_ACCESS_TOKEN") || "",
  phoneNumberId: secrets.get("WHATSAPP_PHONE_NUMBER_ID") || "",
});

export const outboundReady = (config) => Boolean(config.accessToken && config.phoneNumberId);

/** The sender is only ever stored masked, so the record cannot be used to contact anyone. */
export const maskNumber = (raw) => {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.length >= 4 ? `••••${digits.slice(-4)}` : "••••";
};

const toHex = (buffer) =>
  Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

/** sha256=<hex> over the exact raw body, the way Meta signs it. */
export async function signPayload(secret, rawBody) {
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

export async function verifySignature(secret, rawBody, header) {
  const given = String(header || "");
  if (!given.startsWith("sha256=")) return false;
  const expected = await signPayload(secret, rawBody);
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/** Only text messages are handled; anything else is ignored rather than guessed at. */
export function extractTextMessages(body) {
  const out = [];
  for (const entry of body?.entry || []) {
    for (const change of entry?.changes || []) {
      for (const message of change?.value?.messages || []) {
        if (message?.type !== "text") continue;
        const text = String(message?.text?.body || "").trim();
        if (!text) continue;
        out.push({
          from: String(message.from || ""),
          id: String(message.id || "").slice(0, 120),
          text: text.slice(0, 500),
        });
      }
    }
  }
  return out;
}

export async function sendWhatsAppReply({ config, to, text }) {
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${config.phoneNumberId}/messages`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.accessToken}` },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: text.slice(0, 4000) } }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    return { ok: false, status: `reply_failed: HTTP ${response.status}` };
  }
  return { ok: true, status: "replied" };
}

/**
 * A real Meta-format webhook body for the admin message console. The console asks the server
 * to sign this exact string, then posts it to the app's own webhook route.
 */
export function buildConsolePayload(question) {
  const payload = {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "console",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { display_phone_number: "15550000000", phone_number_id: "console" },
              messages: [
                {
                  from: "15550001234",
                  id: `wamid.console.${Date.now()}`,
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  type: "text",
                  text: { body: question },
                },
              ],
            },
          },
        ],
      },
    ],
  };
  return JSON.stringify(payload);
}