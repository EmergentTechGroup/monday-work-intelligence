import { createClientFromRequest } from "npm:@base44/sdk";

/**
 * Readies "Send to WhatsApp" for the morning brief audio on the Ask the agent page.
 *
 * WhatsApp only lets the assistant reply to someone who has messaged it, so the app does not push the
 * audio. Instead this returns a WhatsApp link to the assistant's number with the request already
 * typed. The person taps send on their own phone and the assistant answers in that chat with the
 * audio link (its getBriefingAudio tool). Because the request comes from the phone itself, the audio
 * only ever reaches the WhatsApp chat linked to this account, and the reply window is always open.
 *
 * Checks, in order, all with the caller's own client: signed in (401), admin, because the brief is
 * admin-only (403), a brief exists (404), and this account has a linked WhatsApp chat with the
 * assistant (409, scan the QR code first). The phone number on the chat is never read out or returned.
 * Nothing is written, generated or sent.
 *
 * Input: none. Output: { ok: true, url, date } or { ok: false, status, error }.
 */
const APP_ID = "6b0f1580dd73342f0ad83017";
const AGENT_NAME = "work_intelligence_assistant";
const LINK_ENDPOINT = `https://base44.app/api/apps/${APP_ID}/agents/${AGENT_NAME}/whatsapp`;
const REQUEST_TEXT = "Send me today's briefing audio";

const fail = (status: number, code: string, error: string) =>
  Response.json({ ok: false, status: code, error }, { status });

/** Keeps only the assistant's number from the platform link and sets the prefilled request. */
function requestLink(location: string) {
  let parsed: URL;
  try {
    parsed = new URL(location);
  } catch {
    return null;
  }
  if (parsed.hostname === "wa.me") {
    const number = parsed.pathname.replace(/\//g, "");
    return /^\d{6,15}$/.test(number) ? `https://wa.me/${number}?text=${encodeURIComponent(REQUEST_TEXT)}` : null;
  }
  if (parsed.hostname === "api.whatsapp.com") {
    const number = (parsed.searchParams.get("phone") || "").replace(/\D/g, "");
    return /^\d{6,15}$/.test(number) ? `https://wa.me/${number}?text=${encodeURIComponent(REQUEST_TEXT)}` : null;
  }
  return null;
}

export default async function (req: Request): Promise<Response> {
  const authorization = req.headers.get("Authorization") || "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const base44 = createClientFromRequest(req);

  let caller: any;
  try {
    caller = await base44.auth.me();
  } catch {
    return fail(401, "signed_out", "Sign in to send the brief to WhatsApp.");
  }
  if (!accessToken) return fail(401, "signed_out", "Sign in to send the brief to WhatsApp.");
  if (caller?.role !== "admin") {
    return fail(403, "admin_only", "The morning brief covers the whole portfolio, so only admins can get it.");
  }

  let brief: any;
  try {
    const rows: any = await base44.entities.MorningBrief.list({ limit: 1, sort: "-date" });
    brief = (Array.isArray(rows) ? rows : rows?.items ?? [])[0];
  } catch (error: any) {
    console.error("getBriefingWhatsAppLink brief read failed", error?.status, error?.message);
    return fail(502, "read_failed", "Could not read the morning brief. Try again shortly.");
  }
  if (!brief?.audio_url) {
    return fail(404, "no_brief", "No morning brief has been recorded yet. It is written daily at 7:05 AM ET.");
  }

  // Only this caller's own conversations are listed; the filter keeps the WhatsApp ones.
  let linked = false;
  try {
    const page: any = await base44.agents.listConversations({
      q: { agent_name: AGENT_NAME, "metadata.channel": "whatsapp" },
      sort: "-updated_date",
      limit: 1,
    });
    const list = Array.isArray(page) ? page : page?.items ?? [];
    linked = list.length > 0;
  } catch (error: any) {
    console.error("getBriefingWhatsAppLink conversation check failed", error?.status, error?.message);
    return fail(502, "check_failed", "Could not check your WhatsApp link. Try again shortly.");
  }
  if (!linked) {
    return fail(
      409,
      "not_linked",
      "Scan the QR code on this page and send the code first, then press Send to WhatsApp again.",
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${LINK_ENDPOINT}?token=${encodeURIComponent(accessToken)}`, {
      method: "GET",
      redirect: "manual",
    });
  } catch {
    return fail(502, "link_failed", "Could not reach the WhatsApp link service.");
  }
  const url = requestLink(upstream.headers.get("Location") || "");
  if (!url) return fail(502, "link_failed", "No WhatsApp link was returned for this account.");

  return Response.json({ ok: true, url, date: brief.date });
}
