import { createClientFromRequest } from "npm:@base44/sdk";
import { runWorkAgent } from "../../shared/workAgent.js";

/**
 * The shared read-only work agent, exposed as a backend function so the in-app AI agent
 * ("Work Intelligence Assistant") answers with exactly the same briefing and needs-attention
 * numbers as the Ask the agent page and the WhatsApp channel.
 *
 * The logic is not duplicated here: it comes from base44/shared/workAgent.js, the same module the
 * WhatsApp webhook imports. Signed-in callers only, and the entity reads run as that caller, so the
 * WorkItem read rule decides the record set before anything reaches the model. Never writes.
 *
 * Input:  { question: string }  ("weekly briefing" for the fixed five-line briefing)
 * Output: { ok, status, answer, citations, insufficient_data, basis, records_considered, data_last_refreshed }
 */
export default async function (req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ ok: false, error: "Use POST with { question }." }, { status: 405 });
  }

  const base44 = createClientFromRequest(req);

  try {
    await base44.auth.me();
  } catch {
    return Response.json({ ok: false, error: "Sign in to use the work agent." }, { status: 401 });
  }

  let body: { question?: unknown; query?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Body was not JSON. Send { question }." }, { status: 400 });
  }

  const question = String((body?.question ?? body?.query ?? "") || "").trim().slice(0, 500);
  if (question.length < 2) {
    return Response.json({ ok: false, error: "Send a question, or exactly weekly briefing." }, { status: 400 });
  }

  const result = await runWorkAgent({ base44, question });
  return Response.json({ ok: result.status === "ok", ...result });
}