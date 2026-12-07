import { openItems, rankAttention } from "@/lib/attention";
import { fmtDate, todayUtc } from "@/lib/format";

const APP_URL = "https://monday-work-wise.base44.app";
const asList = (result) => (Array.isArray(result) ? result : result?.items || []);

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** The headline and the top five rows, computed with the same rule the Today page renders. */
export function readBriefing(items = []) {
  const today = todayUtc();
  const rows = rankAttention(items, today);
  const open = openItems(items);
  const headline = `${rows.length} of ${open.length} items need attention this week`;
  const top = rows.slice(0, 5).map((row) => ({
    title: row.item.title || "Untitled item",
    board: row.item.board_name || "No board",
    owner: String(row.item.owner || "").trim() || "Unassigned",
    due: row.item.due_date ? fmtDate(row.item.due_date) : "No due date",
    reason: row.reasons.map((reason) => reason.sentence).join(" "),
  }));
  return { headline, top };
}

function buildBody({ headline, top }) {
  const text = [
    headline,
    "",
    ...top.map((row) => `${row.title} (${row.board})\nOwner: ${row.owner}\nDue: ${row.due}\n${row.reason}\n`),
    `Open Today: ${APP_URL}/today`,
  ].join("\n");

  const rows = top.length
    ? top
        .map(
          (row) => `<tr><td style="padding:14px 0;border-bottom:1px solid #e8e2d9;">
      <p style="margin:0;font:600 16px/1.35 Geist,Arial,sans-serif;color:#14110f;">${escapeHtml(row.title)}</p>
      <p style="margin:4px 0 0;font:14px/1.5 Geist,Arial,sans-serif;color:#6b635b;">${escapeHtml(row.board)} · ${escapeHtml(row.owner)} · ${escapeHtml(row.due)}</p>
      <p style="margin:6px 0 0;font:14px/1.5 Geist,Arial,sans-serif;color:#14110f;">${escapeHtml(row.reason)}</p>
    </td></tr>`,
        )
        .join("")
    : `<tr><td style="padding:14px 0;font:14px/1.5 Geist,Arial,sans-serif;color:#6b635b;">Nothing needs attention right now.</td></tr>`;

  const html = `<!doctype html><html><body style="margin:0;background:#f9f6f0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9f6f0;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border:1px solid #e8e2d9;border-radius:12px;overflow:hidden;">
<tr><td style="background:#ff6a1a;padding:14px 28px;font:600 15px/1.2 Geist,Arial,sans-serif;color:#000000;">Monday Work Intelligence</td></tr>
<tr><td style="padding:28px;">
<p style="margin:0;font:600 22px/1.3 Geist,Arial,sans-serif;color:#14110f;">${escapeHtml(headline)}</p>
<p style="margin:8px 0 0;font:14px/1.5 Geist,Arial,sans-serif;color:#6b635b;">The five items that need a person first, from the same rule the Today page uses.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">${rows}</table>
<p style="margin:22px 0 0;"><a href="${APP_URL}/today" style="display:inline-block;background:#ff6a1a;color:#000000;text-decoration:none;font:600 15px/1 Geist,Arial,sans-serif;padding:12px 20px;border-radius:12px;">Open Today</a></p>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e8e2d9;font:13px/1.5 Geist,Arial,sans-serif;color:#6b635b;">Sent every Monday at 8:00 America/New_York to admins. Nothing is written back to monday.com.</td></tr>
</table></td></tr></table></body></html>`;

  return { text, html };
}

/**
 * Emails the briefing to every admin and records the attempt. Shared by the Monday Briefing
 * workflow (through the route) and the admin Send now button, so both send the same thing.
 */
/** Domains reserved for documentation and testing: never a real inbox. */
const SKIPPED_DOMAINS = ["test.com", "example.com"];
const domainOf = (email) => String(email || "").split("@")[1]?.trim().toLowerCase() || "";

export async function sendMondayBriefing({ base44, triggeredBy = "scheduled" }) {
  const asAdmin = base44.asServiceRole;
  // Read as the person who triggered it, so the team read rule decides what the briefing covers.
  const items = asList(await base44.entities.WorkItem.list({ limit: 500, sort: "due_date" }));
  const { headline, top } = readBriefing(items);
  const { text, html } = buildBody({ headline, top });
  const subject = `Monday briefing: ${headline}`;

  const admins = asList(await asAdmin.entities.User.list()).filter(
    (user) => user.role === "admin" && String(user.email || "").includes("@"),
  );

  // One row per admin: a send counts only when SendEmail confirms success === true.
  const results = [];
  for (const admin of admins) {
    const email = String(admin.email || "");
    const domain = domainOf(email);
    if (SKIPPED_DOMAINS.includes(domain)) {
      results.push({ email, status: "skipped", error: `${domain} is a reserved test domain` });
      continue;
    }
    try {
      const result = await asAdmin.integrations.Core.SendEmail({
        to: email,
        subject,
        html,
        text,
        category: "transactional",
      });
      if (result?.success === true) {
        results.push({ email, status: "sent", error: "" });
      } else {
        results.push({
          email,
          status: "failed",
          error: result?.message || result?.reason || "SendEmail did not confirm success.",
        });
      }
    } catch (error) {
      results.push({ email, status: "failed", error: error?.message || "The send did not complete." });
    }
  }

  const sent = results.filter((row) => row.status === "sent").length;
  const failed = results.filter((row) => row.status === "failed").length;
  const skipped = results.filter((row) => row.status === "skipped").length;

  // Failed when nothing was confirmed sent; partial when any non-skipped recipient failed.
  const outcome = sent === 0 ? "failed" : failed > 0 ? "partial" : "success";
  const detail =
    admins.length === 0
      ? "No admin user has an email address."
      : `${sent} sent, ${failed} failed, ${skipped} skipped.`;

  await asAdmin.entities.BriefingRun.create({
    sent_at: new Date().toISOString(),
    headline,
    subject,
    body: text,
    results,
    recipients: sent,
    outcome,
    detail,
    triggered_by: triggeredBy,
  });

  return { ok: outcome !== "failed", outcome, headline, sent, admins: admins.length, detail };
}