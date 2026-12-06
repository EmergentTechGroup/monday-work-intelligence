import { createClientFromRequest } from "npm:@base44/sdk";

/**
 * Returns a WhatsApp deep link for the Work Intelligence Assistant, for the signed-in caller only.
 *
 * The link is issued by the platform's own agent endpoint, which answers with a redirect to wa.me
 * carrying that caller's activation code. The call sends the caller's own access token as the
 * endpoint expects it and does not follow the redirect; only the Location header is read. The token
 * and the platform link are never returned, logged or displayed. Nothing is written, no secret used.
 *
 * Input: none. Output: { ok: true, url } when the redirect points at wa.me or api.whatsapp.com,
 * otherwise { ok: false, error } with the HTTP status.
 */
const APP_ID = "6b0f1580dd73342f0ad83017";
const AGENT_NAME = "work_intelligence_assistant";
const LINK_ENDPOINT = `https://base44.app/api/apps/${APP_ID}/agents/${AGENT_NAME}/whatsapp`;
const ALLOWED_PREFIXES = ["https://wa.me/", "https://api.whatsapp.com/"];

export default async function (req: Request): Promise<Response> {
  const authorization = req.headers.get("Authorization") || "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";

  const base44 = createClientFromRequest(req);
  try {
    await base44.auth.me();
  } catch {
    return Response.json({ ok: false, error: "Sign in to get a WhatsApp link." }, { status: 401 });
  }

  if (!accessToken) {
    return Response.json({ ok: false, error: "Sign in to get a WhatsApp link." }, { status: 401 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${LINK_ENDPOINT}?token=${encodeURIComponent(accessToken)}`, {
      method: "GET",
      redirect: "manual",
    });
  } catch {
    return Response.json({ ok: false, error: "Could not reach the WhatsApp link service." }, { status: 502 });
  }

  const location = upstream.headers.get("Location") || "";
  const isWhatsAppLink = ALLOWED_PREFIXES.some((prefix) => location.startsWith(prefix));

  if (!isWhatsAppLink) {
    return Response.json(
      { ok: false, error: "No WhatsApp link was returned for this account." },
      { status: upstream.status >= 400 ? upstream.status : 502 },
    );
  }

  return Response.json({ ok: true, url: location });
}