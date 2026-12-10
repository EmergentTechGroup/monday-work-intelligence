import { createClientFromRequest } from "npm:@base44/sdk";
import { todayInNewYork } from "../../shared/dates.ts";

/**
 * The newest saved morning brief audio, for the Work Intelligence Assistant to hand out when someone
 * asks for it (in the app or on WhatsApp, where the native channel runs the tool as the linked account).
 *
 * The read runs with the caller's own client, so the MorningBrief read rule (admin only) decides who
 * gets it: a member gets a plain refusal and nothing about the brief. Nothing is generated or written
 * here; the stored audio_url is returned as saved, so asking costs no speech credits.
 *
 * Input: none. Output: { ok: true, date, is_today, audio_url, text } or { ok: false, status, error }.
 */
export default async function (req: Request): Promise<Response> {
  const base44 = createClientFromRequest(req);

  let caller: any;
  try {
    caller = await base44.auth.me();
  } catch {
    return Response.json(
      { ok: false, status: "signed_out", error: "Sign in to get the morning brief." },
      { status: 401 },
    );
  }
  if (caller?.role !== "admin") {
    return Response.json(
      { ok: false, status: "admin_only", error: "The morning brief covers the whole portfolio, so only admins can get it." },
      { status: 403 },
    );
  }

  let rows: any;
  try {
    rows = await base44.entities.MorningBrief.list({ limit: 1, sort: "-date" });
  } catch (error: any) {
    console.error("getBriefingAudio read failed", error?.status, error?.message);
    return Response.json(
      { ok: false, status: "read_failed", error: "Could not read the morning brief. Try again shortly." },
      { status: 502 },
    );
  }

  const brief = (Array.isArray(rows) ? rows : rows?.items ?? [])[0];
  if (!brief?.audio_url) {
    return Response.json(
      { ok: false, status: "no_brief", error: "No morning brief has been recorded yet. It is written daily at 7:05 AM ET." },
      { status: 404 },
    );
  }

  return Response.json({
    ok: true,
    date: brief.date,
    is_today: brief.date === todayInNewYork(),
    audio_url: brief.audio_url,
    text: brief.text,
  });
}
