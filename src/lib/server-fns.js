import { createServerFn } from "@tanstack/react-start";
import { setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { hasMondayToken, readWeather, syncMondayBoards } from "@/lib/integrations.server";
import { readOutsideContext } from "@/lib/outsideContext.server";
import { runWorkAgent } from "@/lib/workAgent.server";
import { sendMondayBriefing } from "@/lib/briefing.server";
import { endVoiceCall, startVoiceCall } from "@/lib/voice.server";
import { buildConsolePayload, readWhatsAppConfig, signPayload } from "@/lib/whatsapp.server";
import { extractPlan } from "@/lib/planImport.server";

const ADMIN_ONLY = "Only an admin can run a Monday.com sync.";

/** Booleans only: whether a credential exists on the server, never the value. */
export const getIntegrationState = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async () => {
    const whatsapp = readWhatsAppConfig();
    return {
      monday_token_configured: hasMondayToken(),
      whatsapp: {
        verify_token: Boolean(whatsapp.verifyToken),
        app_secret: Boolean(whatsapp.appSecret),
        access_token: Boolean(whatsapp.accessToken),
        phone_number_id: Boolean(whatsapp.phoneNumberId),
      },
      checked_at: new Date().toISOString(),
    };
  });

/**
 * Outside data source, read on the server and cached for 30 minutes in a stored record.
 * Isolated: a failure falls back to the saved reading and never breaks the rest of the app.
 */
export const getWeather = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => readWeather({ asAdmin: context.getBase44().asServiceRole }));

/**
 * US holidays and a 7-day forecast for the configured location. No secrets, no credits.
 * Never throws: a failure comes back as ok:false with a category, so pages keep working.
 */
export const getOutsideContext = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(({ context }) => readOutsideContext({ base44: context.getBase44() }));

/** Manual, read-only Monday.com sync. Writes a SyncRun record with counts and a sanitized error. */
export const runMondaySync = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (context.user.role !== "admin") {
      return { ok: false, outcome: "blocked", error_category: "permission", message: ADMIN_ONLY };
    }
    const asAdmin = context.getBase44().asServiceRole;
    const run = await syncMondayBoards({ asAdmin, triggeredBy: context.user.email || "admin" });
    return {
      ok: run.outcome === "success",
      outcome: run.outcome,
      inserted: run.inserted ?? 0,
      updated: run.updated ?? 0,
      skipped: run.skipped ?? 0,
      error_category: run.error_category,
      error_summary: run.error_summary,
      message: run.outcome === "success" ? "Sync completed." : run.error_summary || "Sync did not complete successfully.",
    };
  });

/**
 * Read-only work agent for the in-app chat. Retrieval uses the caller's own client, so entity
 * access rules decide the record set before a single byte reaches the model.
 */
export const askWorkAgent = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ question: z.string().trim().min(2).max(500) }))
  .handler(({ data, context }) => runWorkAgent({ base44: context.getBase44(), question: data.question }));

/**
 * Builds a real Meta-format webhook body and signs it with WHATSAPP_APP_SECRET on the server,
 * so the admin message console never handles the secret and still exercises the signed path.
 */
export const signWhatsAppTestMessage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ question: z.string().trim().min(2).max(500) }))
  .handler(async ({ data, context }) => {
    if (context.user.role !== "admin") {
      return { ok: false, error: "Only an admin can use the message console." };
    }
    const config = readWhatsAppConfig();
    const raw = buildConsolePayload(data.question);
    return {
      ok: true,
      raw,
      signature: config.appSecret ? await signPayload(config.appSecret, raw) : null,
    };
  });

/**
 * Voice assistant. Signed-in callers only: every minute of a call bills the workspace's credits,
 * and the call's tools run with the caller's own read rules.
 */
export const startVoiceSession = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ sdp: z.string().min(1).max(20000) }))
  .handler(async ({ data, context }) => {
    const session = await startVoiceCall({ base44: context.getBase44(), sdp: data.sdp, userId: context.user.id });
    return { sessionId: session.sessionId, sdp: session.sdp, expiresAt: session.expiresAt };
  });

export const endVoiceSession = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ sessionId: z.string().min(1).max(200) }))
  .handler(async ({ data, context }) => {
    const result = await endVoiceCall({
      base44: context.getBase44(),
      sessionId: data.sessionId,
      userId: context.user.id,
    });
    if (!result.ended) {
      setResponseStatus(403);
      throw Object.assign(new Error("That voice session is not yours to end."), { status: 403 });
    }
    return { ok: true };
  });

/** Admin Send now: the same computation and email the scheduled workflow runs. */
export const sendBriefingNow = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (context.user.role !== "admin") {
      return {
        ok: false,
        outcome: "blocked",
        headline: "",
        sent: 0,
        admins: 0,
        detail: "Only an admin can send the briefing.",
      };
    }
    return sendMondayBriefing({
      base44: context.getBase44(),
      triggeredBy: `manual:${context.user.email || "admin"}`,
    });
  });

/** Admin Refresh now: the same per-board scoring the daily workflow runs. */
export const refreshRiskSnapshots = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (context.user.role !== "admin") {
      return { ok: false, error: "Only an admin can rebuild the risk radar." };
    }
    const response = await context.getBase44().functions.invoke("buildRiskSnapshot", {});
    return response?.data ?? response;
  });

const PROPOSED_ROW = z.object({
  name: z.string().trim().min(1).max(200),
  due_date: z.string().trim().max(40).optional().default(""),
  hours: z.number().nullable().optional(),
  owner_role: z.string().trim().max(120).optional().default(""),
  depends_on: z.string().trim().max(200).optional().default(""),
});

/** Reads an uploaded plan file into reviewable rows. Nothing is saved here. */
export const extractPlanFile = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      file_uri: z.string().trim().min(1).max(600),
      kind: z.enum(["document", "csv"]),
    }),
  )
  .handler(({ data, context }) =>
    extractPlan({ base44: context.getBase44(), fileUri: data.file_uri, kind: data.kind }),
  );

/** Saves the rows the person confirmed, tagged with the file they came from. */
export const saveProposedItems = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      plan_file_name: z.string().trim().min(1).max(200),
      source_kind: z.enum(["document", "csv"]),
      client: z.string().trim().max(200).optional().default(""),
      rows: z.array(PROPOSED_ROW).min(1).max(200),
    }),
  )
  .handler(async ({ data, context }) => {
    const records = data.rows.map((row) => ({
      plan_file_name: data.plan_file_name,
      source_kind: data.source_kind,
      client: data.client,
      name: row.name,
      due_date: row.due_date || "",
      hours: typeof row.hours === "number" ? row.hours : null,
      owner_role: row.owner_role || "",
      depends_on: row.depends_on || "",
    }));
    const created = await context.getBase44().entities.ProposedItem.bulkCreate(records);
    return { ok: true, created: created?.length ?? records.length };
  });

/** Admin Regenerate: rewrites and re-voices today's brief instead of replaying the saved audio. */
export const regenerateMorningBrief = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (context.user.role !== "admin") {
      return { ok: false, error: "Only an admin can regenerate the morning brief." };
    }
    const response = await context.getBase44().functions.invoke("createMorningBrief", { force: true });
    return response?.data ?? response;
  });