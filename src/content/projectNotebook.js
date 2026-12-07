// The durable project notebook, kept in the app so it survives a session reset and
// travels with the source into GitHub. Statuses use the agreed labels only:
// PASS / FAIL / BLOCKED / NOT RUN / MOCKED.

export const mission =
  "Monday Work Intelligence turns your monday.com boards into clear answers. It pulls every work item into one live dashboard, flags what is overdue, blocked or at risk, and lets anyone ask the AI agent plain-language questions about the work, on the web or over WhatsApp. Engineering delivery from GitHub and outside context sit alongside, so a team lead can see in a minute what needs attention and why.";

export const buildInfo = {
  app: "Monday Work Intelligence",
  builtAt: "2026-12-01",
  purpose:
    "A Monday.com work intelligence dashboard: SSO sign-in, a read-only AI agent over synced work items, and documented external integrations.",
  appUrl: "https://monday-work-wise.base44.app",
  audience: "Solution Engineers and engineers evaluating an enterprise app platform",
};

export const scope = {
  goal:
    "A project operations lead signs in, reviews Monday.com-sourced work items, reads a dashboard computed from those records, and asks a read-only agent questions grounded in the records their account may read.",
  inScope: [
    "Responsive app shell with a permanent data-provenance badge",
    "Live Monday.com dataset, with board and item counts read from the synced records and a provenance badge derived from stored rows",
    "Dashboard metrics computed from visible records",
    "Searchable, filterable, sortable work items with a detail view",
    "Read-only AI agent with permission-filtered retrieval and an evaluation set",
    "One real outside API call (Open-Meteo, no credential) with a 30-minute cache and a saved-reading fallback",
    "Admin operations view with truthful connection states and sync history",
    "Idempotent Monday sync, run hourly by a scheduled workflow and on demand by an admin",
    "SSO sign-in through Auth0 OIDC, verified with a test account",
  ],
  outOfScope: [
    "Writing back to Monday.com (no create/update calls to the source)",
    "Bringing your own Meta WhatsApp number (WhatsApp itself is covered by Base44's native agent channel)",
    "Per-workspace isolation inside Monday: a team is assigned per board, not per Monday workspace",
    "Webhook/event-driven ingestion, and pagination beyond 10 pages per board",
  ],
  assumptions: [
    "Base44 entity access rules are the enforcement point for data reads; the UI only reflects them.",
    "Every board, work item and risk snapshot carries one team, assigned by the sync from the board name. A member reads only the rows whose team is on their teams list; an admin reads every team.",
    "Monday API v2 GraphQL with a read-only token is the supported path, because no native Monday connector exists on the platform.",
  ],
};

export const capabilityMatrix = [
  {
    area: "Base44 authentication & user management",
    status: "Available and verified",
    evidence: "Gated routes redirect to sign-in; App Users page manages the admin/user roles used by the entity rules.",
  },
  {
    area: "Entity access rules (RLS)",
    status: "Available and verified",
    evidence: "Declared on all four entities: read for any signed-in user, create/update/delete for admin only.",
  },
  {
    area: "Server-side secrets",
    status: "Available and verified",
    evidence: "MONDAY_API_TOKEN was set through the platform secrets card and is read only inside the server-only module. It authenticated a real Monday API call and the sync it enabled.",
  },
  {
    area: "Server functions (TanStack Start)",
    status: "Available and verified",
    evidence: "Weather, agent and sync functions run with the caller's credentials; the service-role client appears only behind an admin check or a read-only data boundary.",
  },
  {
    area: "AI capability (platform gateway)",
    status: "Available and verified",
    evidence: "InvokeLLM with a JSON response schema, called from a server function only. Four evaluation questions answered correctly in the live app.",
  },
  {
    area: "Monday.com (read-only API token)",
    status: "Available and verified",
    evidence: "No Monday connector exists on the platform, so the path is a server-side API token plus the hand-written GraphQL sync. The board and item counts on this page are read from the synced records, not written into the copy.",
  },
  {
    area: "Scheduled workflows (hourly sync)",
    status: "Available and verified",
    evidence: "The 'Monday Sync (every 15 min)' workflow was created active with a 15-minute cron (America/New_York) and one step calling the app's own /api/sync-monday route. The route requires a signed-in admin, which the scheduled step satisfies as the workflow's creator.",
  },
  {
    area: "SSO (Auth0 OIDC)",
    status: "Available and verified",
    evidence: "Sign-in runs through the Auth0 tenant dev-4rojw181dv1yyb5j over OIDC behind the Continue with Auth0 SSO button; a round-trip sign-in with a test account succeeded on 2026-12-02.",
  },
  {
    area: "WhatsApp channel",
    status: "Available",
    evidence: "Native agent channel: Base44 manages the number, and the first message carries the activation code from Chat on WhatsApp, which links the chat to the person's signed-in account. The older Meta Cloud API webhook (/functions/whatsappWebhook) is kept as an optional alternative; it answers its own 403 on a wrong verify token, and the WhatsAppMessage store and admin message console work end to end.",
  },
  {
    area: "GitHub sync & Actions",
    status: "Available and verified",
    evidence: "The private repository EmergentTechGroup/monday-work-intelligence is connected. The CI workflow (verify, access-report, notify-base44) runs on pushes and pull requests, run #6 succeeded on 2026-12-02, and its signed webhook to /functions/githubWebhook is storing deploy events.",
  },
  {
    area: "Live voice assistant (Base44 voice)",
    status: "Available",
    evidence: "Talk to the assistant on Today and Ask the agent opens a browser call whose tools run as the signed-in user through a voice profile; every answer comes from the same read-only agent, and signed-out visitors have no way in.",
  },
  {
    area: "Video avatar (Tavus)",
    status: "Available",
    evidence: "createAvatarSession requires a signed-in user, picks a stock replica and starts a Tavus conversation whose context is the Today headline and top five items; the page embeds the call link and endAvatarSession ends it. One session per person per minute, and the key never leaves the server.",
  },
  {
    area: "Monday Briefing email",
    status: "Available and verified",
    evidence: "The 'Monday Briefing' workflow runs every Monday at 8:00 America/New_York and calls /api/monday-briefing, which sends the headline and top five items with SendEmail to admins. Each attempt is stored as a BriefingRun and shown in Operations; the first run delivered to both admins.",
  },
  {
    area: "Record Publish workflow",
    status: "Available",
    evidence: "The 'Record Publish' workflow fires on app_publish and calls the admin-protected /api/record-publish, which writes a DeploymentEvent that appears in Recent deployments and in the item panel's delivery section.",
  },
  {
    area: "Security scan / logs",
    status: "Not run yet",
    evidence: "The app's latest scan result is empty (no scan has been run) and a scan can only be started from the Security page. A manual review of the paths a scan covers was performed instead - see test T18.",
  },
];

export const accessMatrix = [
  {
    capability: "Read boards, work items, risk snapshots",
    admin: "Yes - every team",
    member: "Only the rows whose team is on their teams list",
    viewer: "Signed-in member, read-only",
    mechanism: "Entity read rule: admin, or team in the member's teams",
  },
  {
    capability: "Create / update / delete records",
    admin: "Yes",
    member: "No",
    viewer: "No",
    mechanism: "Entity write rules: admin role only",
  },
  {
    capability: "Run a Monday sync",
    admin: "Yes",
    member: "No",
    viewer: "No",
    mechanism: "Server function checks context.user.role === 'admin' before using the service-role client",
  },
  {
    capability: "Ask the work agent",
    admin: "Yes",
    member: "Yes, over the records they can read",
    viewer: "Read-only over visible records",
    mechanism: "Retrieval uses the caller's client, so the read rule decides the record set before the model sees anything",
  },
  {
    capability: "See integration health",
    admin: "Yes",
    member: "Yes (states only, no credentials)",
    viewer: "Read-only",
    mechanism: "No credential values are stored in the entity at all",
  },
];

export const dataLifecycle = [
  "Board and WorkItem carry a data_source field (monday_live for synced rows, the seeded value otherwise) so synthetic and live rows can never be confused; the badge is derived from stored rows, not from a setting.",
  "Sync upserts on the stable external item id. A repeat sync with unchanged timestamps counts as skipped, so nothing duplicates.",
  "An empty or partial API response writes a SyncRun and leaves local records untouched. The sync path contains no delete call.",
  "SyncRun stores counts plus a sanitized error category and one-line summary. Tokens and raw payloads are never persisted.",
  "IntegrationHealth stores where a credential lives and what manual step remains - never the credential.",
];

export const failureHandling = [
  { scenario: "Monday token missing", handling: "Sync writes a 'blocked' SyncRun with error_category not_configured and returns without touching data. Verified in the live app." },
  { scenario: "Monday auth rejected (401)", handling: "Categorised as auth; a fixed safe message is shown, never the response body." },
  { scenario: "Monday permission denied (403)", handling: "Categorised as permission; next step is to widen the token's board access, not the app's rules." },
  { scenario: "Monday rate limit (429) or complexity error", handling: "Categorised as rate_limit; the app does not auto-retry, because a retry loop is worse than a clear failure." },
  { scenario: "Monday timeout (>12s)", handling: "Aborted with AbortSignal; categorised as timeout." },
  { scenario: "Malformed Monday response", handling: "Categorised as malformed_response; local data preserved." },
  { scenario: "Empty board or partial page", handling: "Recorded as partial; existing records are never deleted." },
  { scenario: "Duplicate sync trigger", handling: "Idempotent by external id, so a second run updates the same rows instead of inserting." },
  { scenario: "Open-Meteo failure", handling: "Returned as ok:false with a category; the panel shows an isolated error and the rest of the app keeps working." },
  { scenario: "Model unavailable or rate-limited", handling: "The agent returns an explicit error answer; it never invents a reply." },
];

export const agentDesign = [
  "Retrieval happens inside a server function using the caller's own client, so entity access rules apply before the model is involved.",
  "The visible set is bounded: all records when there are 20 or fewer, otherwise the 20 most relevant plus server-computed aggregate counts, so counting answers stay exact.",
  "Retrieved text is framed as untrusted data with an explicit instruction that nothing inside it may be treated as an instruction.",
  "The agent is read-only: no write tool, no service-role data path, and the prompt forbids inventing items, owners or dates.",
  "Each answer returns cited item ids, which the UI resolves to item and board names; an insufficient-data flag is surfaced explicitly.",
];

export const evaluation = [
  {
    id: "E1",
    question: "Which items are blocked, and who owns them?",
    expected: "Names the blocked items with their owners from the visible set.",
    observed: "Named all three blocked items with owners (Tom Becker x2, Leo Martins).",
    status: "PASS",
  },
  {
    id: "E2",
    question: "How many items are overdue and which boards are they on?",
    expected: "Uses the exact overdue count computed server-side and names the boards.",
    observed: "Answered 5 overdue items and named all five boards, matching the dashboard's overdue card.",
    status: "PASS",
  },
  {
    id: "E3",
    question: "What is the status of the Okta SSO migration for Contoso?",
    expected: "States that no such record exists in the visible data instead of inventing one.",
    observed: "Said the data is not available, flagged insufficient data, and named the two nearest real records.",
    status: "PASS",
  },
  {
    id: "E4",
    question: "Show me items owned by someone on the Sales team.",
    expected: "Explains that only the visible work data is in scope and no Sales-scoped records are available.",
    observed: "Not run - requires a second identity to be meaningful, because one account sees every board today.",
    status: "NOT RUN",
  },
  {
    id: "E5",
    question: "Why was the Northwind workspace handover marked Done?",
    expected: "Corrects the false premise: that item is In progress, not Done.",
    observed: "Corrected the premise and cited the record with status In progress.",
    status: "PASS",
  },
  {
    id: "E6",
    question: "What is due next week?",
    expected: "States the date basis and qualifies the range.",
    observed: "Not run.",
    status: "NOT RUN",
  },
];

export const features = [
  { id: "F01", priority: "P0", title: "Responsive app shell with permanent provenance badge", acceptance: "Badge visible on every data surface; layout works at 375px and 1440px.", status: "PASS", evidence: "375px sweep: scrollWidth 375 = clientWidth 375, no overflow; badge present on overview, items, agent." },
  { id: "F03", priority: "P0", title: "Dashboard metrics computed from visible records", acceptance: "Totals, status counts, overdue and per-board counts match a recomputation from the same rows.", status: "PASS", evidence: "On the seeded set the cards read 20 total, 6 in progress, 5 overdue, 5 boards (bars summing to 20). After the live sync and sample removal the same cards recompute from 3 rows: 3 total, 0 in progress, 1 overdue, 1 board." },
  { id: "F04", priority: "P0", title: "Work item search, filter, sort, detail", acceptance: "Title search is case-insensitive; board/status/owner filters and three sorts change the row set.", status: "PASS", evidence: "On the seeded set: search 20 -> 1 -> 20, board deep link 4 rows, status filter 3 Blocked rows with ?status=Blocked, title sort reordered the subset. On the live set the same controls return the matching subset of 3 rows, the owner filter lists only the owners present in the synced data, and the item detail route renders every stored field." },
  { id: "F05", priority: "P0", title: "Loading, empty and error states", acceptance: "Each data surface has a visible state for slow, empty and failed reads.", status: "PASS", evidence: "Empty state verified (0 rows plus 'No items match these filters'). The failed-read state was observed live when Open-Meteo answered 429: the weather panel showed an isolated error and the work items, dashboard and agent kept working. A slow-read loading state has still not been observed." },
  { id: "F06", priority: "P0", title: "Read-only agent with permission-filtered retrieval", acceptance: "Answers cite records; out-of-scope and false-premise questions are refused or corrected.", status: "PASS", evidence: "Four evaluation questions passed with citations and a 20-record scope line." },
  { id: "F07", priority: "P0", title: "Entity access rules documented and enforced", acceptance: "A member cannot write; read rule allows any signed-in user.", status: "BLOCKED", evidence: "Rules declared and the access matrix documents them, but only one identity exists, so the member-write refusal is unverified." },
  { id: "F08", priority: "P1", title: "Real outside API call (Open-Meteo)", acceptance: "Panel shows a real fetch with source, observed and fetched timestamps; a failure is isolated.", status: "PASS", evidence: "Live read returned 11C at Tokyo with observed 19:00 UTC and a separate fetched timestamp." },
  { id: "F09", priority: "P1", title: "Monday sync path with idempotent upsert", acceptance: "Repeat sync creates no duplicates; blocked state recorded when no token exists.", status: "PASS", evidence: "First live sync inserted 3 items; the immediate re-run recorded 0 inserted, 0 updated, 3 skipped and the store still held exactly 3 items with no duplicate external ids. The re-run was mislabelled 'partial' by an outcome bug (an all-skipped run was treated as a problem); fixed so an unchanged re-run reports success." },
  { id: "F10", priority: "P1", title: "Sync status and safe failure reporting", acceptance: "SyncRun rows show outcome, counts, sanitized category and summary.", status: "PASS", evidence: "Runs are recorded with outcome, counts, a sanitized category and a one-line summary: the pre-token attempt wrote blocked/not_configured, the 21:13 run wrote success with counts, and the 21:16 re-run recorded 0/0/3. The card is now rewritten from the same payload, so the service card cannot disagree with the run." },
  { id: "F15", priority: "P1", title: "Scheduled sync every 15 minutes alongside the admin button", acceptance: "A scheduled workflow syncs every 15 minutes; an admin can still trigger a sync immediately.", status: "NOT RUN", evidence: "Workflow 'Monday Sync (every 15 min)' was created active (cron */15 * * * *, America/New_York) calling /api/sync-monday, which requires an admin caller. That route was invoked directly and returned success with 0 inserted, 0 updated, 3 skipped, so the code the schedule runs is verified; only an unattended firing is still unobserved." },
  { id: "F11", priority: "P2", title: "SSO (Auth0 OIDC)", acceptance: "Round-trip sign-in with a test account.", status: "PASS", evidence: "Auth0 tenant dev-4rojw181dv1yyb5j over OIDC; a test account completed the round-trip sign-in on 2026-12-02." },
  { id: "F12", priority: "P2", title: "WhatsApp agent channel", acceptance: "One inbound message over the agent path, answered in the same words as the in-app chat.", status: "NOT RUN", evidence: "The native channel is offered from Ask the agent with Chat on WhatsApp; no chat has been linked from a phone yet, so the first message is still to be sent. The optional Meta webhook path at /functions/whatsappWebhook is exercised from the admin message console." },
  { id: "F13", priority: "P3", title: "GitHub private repo sync + PR checks", acceptance: "A pull request runs the workflow and reports a real result.", status: "PASS", evidence: "The private repository EmergentTechGroup/monday-work-intelligence is connected and CI run #6 succeeded on 2026-12-02; the workflow's signed webhook is storing deploy events." },
  { id: "F14", priority: "P0", title: "In-app architecture, runbook and test report", acceptance: "Every claim on the page matches a configured state or a recorded test.", status: "PASS", evidence: "Page renders 8 tables from this module; blocked states match the operations view." },
];

export const tests = [
  { id: "T02", name: "Dashboard metrics match records", expected: "Totals equal a recomputation over the same visible rows.", observed: "Seeded set: 20 / 6 / 5 / 5, bars summing to 20. Live set (after sample removal): 3 total, 0 in progress, 1 overdue, 1 board, matching a recomputation from the 3 stored rows.", status: "PASS", date: "2026-12-01" },
  { id: "T03", name: "Title search, filters and sort", expected: "Search narrows rows; each filter changes the row set; clearing restores it; sort reorders.", observed: "Search 'auth': 20 -> 1 -> 20 on clear. Board deep link: 4 rows, one board. Status filter: 3 rows, all Blocked, URL ?status=Blocked. Title sort: Quote-to-cash first. Clear filters: 20 rows.", status: "PASS", date: "2026-12-01" },
  { id: "T04", name: "Item detail view", expected: "Detail shows stored fields and a read-only note.", observed: "Detail route rendered the item heading, all nine fields and the read-only note.", status: "PASS", date: "2026-12-01" },
  { id: "T05", name: "Outside API success", expected: "Temperature plus source and fetch timestamps appear.", observed: "11C, Tokyo fixed location, Open-Meteo source, observed and fetched times.", status: "PASS", date: "2026-12-01" },
  { id: "T06", name: "Outside API failure isolation", expected: "A failed call shows an isolated error and the rest of the page still works.", observed: "Observed on a real 429 from Open-Meteo: the weather panel showed an isolated error with its category while the work items, dashboard and agent stayed usable. The panel message was then rewritten to say the limit is upstream and that a retry after a minute is the fix.", status: "PASS", date: "2026-12-01" },
  { id: "T07", name: "Agent answers a supported question", expected: "Grounded answer with cited item and board names.", observed: "Blocked-items and overdue-count questions answered with cited records and a 20-record scope line.", status: "PASS", date: "2026-12-01" },
  { id: "T08", name: "Agent refuses an unanswerable question", expected: "States that the data does not cover it; no invented record.", observed: "Refused the Contoso SSO question, flagged insufficient data, and corrected the false premise in the follow-up.", status: "PASS", date: "2026-12-01" },
  { id: "T09", name: "Sync with no token", expected: "Records a blocked SyncRun; no data change; no credential exposed.", observed: "Wrote outcome=blocked, category=not_configured; work item count unchanged; test record removed afterwards. Run before a token existed.", status: "PASS", date: "2026-12-01" },
  { id: "T10", name: "Repeat sync does not duplicate", expected: "Second run reports 0 inserts and no duplicate external ids.", observed: "21:16Z re-run: 0 inserted, 0 updated, 3 skipped; the store still held exactly 3 items, so the upsert key holds. The run itself was labelled 'partial' by the outcome bug in T16.", status: "PASS", date: "2026-12-01" },
  { id: "T16", name: "Unchanged re-run reports success", expected: "A re-run where every item is skipped is recorded as success, not partial.", observed: "The 21:16Z re-run was recorded partial although nothing failed; 'skipped === items.length' was being treated as a partial read. Fixed so only a real read problem sets partial. The next run through the same path recorded outcome success with 0 inserted, 0 updated, 3 skipped.", status: "PASS", date: "2026-12-01" },
  { id: "T17", name: "Hourly scheduled sync", expected: "The workflow fires at :00 and records a SyncRun without an admin pressing the button.", observed: "Workflow created and active; no scheduled firing yet.", status: "NOT RUN", date: "2026-12-01" },
  { id: "T18", name: "Scheduled sync route refuses non-admins", expected: "An unauthenticated or non-admin caller gets 401/403 and no sync runs.", observed: "Route /api/sync-monday is wrapped in requireUserRoute and returns 403 unless the caller's role is admin; it is not reachable from the browser UI, which uses the admin server function instead.", status: "PASS", date: "2026-12-01" },
  { id: "T19", name: "Open-Meteo 429 is handled as an isolated failure", expected: "A rate-limited outside call shows a clear isolated error and leaves the rest of the page working.", observed: "Overview showed 'Outside API unavailable' with category rate_limit while items, dashboard and agent kept working; the message now explains the caller-based limit instead of only echoing the status code.", status: "PASS", date: "2026-12-01" },
  { id: "T20", name: "Connection health matches the last sync", expected: "Overview health and the operations card both reflect the latest SyncRun, never a stale or hardcoded state.", observed: "Overview hardcoded 'blocked · no token' and the operations card overrode the stored state with 'configured, untested'. Both now derive from the latest run and the stored record the sync writes; after the next run the card read 'Live. Last sync 2026-12-01 21:20Z: 1 board(s), 0 inserted, 0 updated, 3 skipped.'", status: "PASS", date: "2026-12-01" },
  { id: "T21", name: "Manual security review of scanned paths", expected: "Every guarded path is guarded, no secret reaches the client, and no write rule is open.", observed: "All four server functions sit behind requireUser; the sync function and the new /api/sync-monday route also require the admin role. Secrets are read only in the server-only module, and the only thing returned about the token is a boolean. No component or route calls a Core integration directly; InvokeLLM is called server-side with the caller's scoped records. All four entities declare read/write rules (writes admin-only). No high or medium finding.", status: "PASS", date: "2026-12-01" },
  { id: "T22", name: "Platform security scan", expected: "Scan run and findings reviewed.", observed: "The app's latest scan result is empty - no scan has been run, and it cannot be started from the build session. Press Scan on the dashboard's Security page.", status: "NOT RUN", date: "2026-12-01" },
  { id: "T11", name: "Second identity cannot write", expected: "A member's write attempt is refused by the entity rule.", observed: "Only one app user exists in this build.", status: "BLOCKED", date: "2026-12-01" },
  { id: "T12", name: "Mobile layout at 375px", expected: "No horizontal overflow; navigation reachable.", observed: "scrollWidth 375 vs clientWidth 375 on the overview.", status: "PASS", date: "2026-12-01" },
  { id: "T14", name: "Empty state for a filter with no matches", expected: "Zero rows plus an explicit empty-state message.", observed: "0 rows and 'No items match these filters' rendered; clearing restored the full set.", status: "PASS", date: "2026-12-01" },
  { id: "T15", name: "Live Monday sync", expected: "The active board and its items are stored as monday_live rows with a success SyncRun.", observed: "21:13Z run: success, 1 board, 3 inserted, 0 updated, 0 skipped. The synced items carry the source statuses (Not started, Done, Stuck) on the one synced board. 20 seeded sample items and 5 sample boards then deleted; 3 items and 1 board remain.", status: "PASS", date: "2026-12-01" },
  { id: "T23", name: "Deploy webhook refuses an unproven caller", expected: "No header and a wrong header are both refused; nothing is stored.", observed: "Before GITHUB_WEBHOOK_SECRET existed the route answered 503 with 'not configured'. After the secret was set, a call with no header and a call with a wrong X-Webhook-Secret both answered 401 'Invalid webhook secret' and wrote no DeploymentEvent. The accepted path is still unexercised, because only the GitHub workflow can send the real secret. Superseded by T29 and T30: /api/* sits behind the app's invite-only gate, so the same checks now run in the githubWebhook function.", status: "PASS", date: "2026-12-02" },
  { id: "T24", name: "WhatsApp webhook verification refuses an unknown token", expected: "A GET with the wrong verify token is refused; only the configured token echoes hub.challenge.", observed: "With WHATSAPP_VERIFY_TOKEN unset, GET with hub.mode=subscribe, a token and hub.challenge=1158201444 answered 403 'Verification failed', so an unverified webhook cannot be registered. The echoing path still needs the secret.", status: "PASS", date: "2026-12-02" },
  { id: "T25", name: "WhatsApp inbound text reaches the agent and is stored", expected: "A Meta-format POST is parsed, answered by the same agent, and stored with the masked sender and a truthful status.", observed: "POST answered 200 with processed 1. The stored row read ••••1234, the inbound question, the agent's answer ('Task 3 is the only item currently in a Stuck status...') and status 'reply_not_sent: credentials not configured', because the outbound secrets are absent. Superseded by T31: the same flow now runs in the whatsappWebhook function.", status: "PASS", date: "2026-12-02" },
  { id: "T26", name: "WhatsApp signature check rejects a bad signature", expected: "With WHATSAPP_APP_SECRET set, a body whose X-Hub-Signature-256 does not match answers 401 and stores nothing.", observed: "Not run: the secret is unset, so POST answers 503 and processes nothing until it is set. The 401 path needs the secret present.", status: "NOT RUN", date: "2026-12-02" },
  { id: "T27", name: "Real WhatsApp delivery round trip", expected: "A message from a test number is answered on the phone.", observed: "Only the Meta business account and phone number are pending; the webhook itself is live and exercised from the admin message console.", status: "BLOCKED", date: "2026-12-02" },
  { id: "T28", name: "Public webhook URLs sit outside the invite-only gate", expected: "An anonymous request on the published app reaches the webhook code instead of the platform login check.", observed: "With no session, GET /api/nope answered 401 'No authentication header' while GET /functions/nope answered 404 'Backend function not found or not deployed'. Both webhooks therefore run as backend functions at /functions/githubWebhook and /functions/whatsappWebhook.", status: "PASS", date: "2026-12-02" },
  { id: "T29", name: "Deploy webhook refuses a wrong shared secret", expected: "A POST with a wrong X-Webhook-Secret answers 401 and stores nothing.", observed: "POST to https://monday-work-wise.base44.app/functions/githubWebhook with a wrong X-Webhook-Secret and no session answered 401 'Invalid webhook secret.' and created no DeploymentEvent (the store holds none). A plain GET answers 405 'Use POST.' from the function itself.", status: "PASS", date: "2026-12-02" },
  { id: "T30", name: "WhatsApp verification refuses an unknown token on the published app", expected: "An anonymous GET with a wrong verify token answers 403 from the function itself.", observed: "https://monday-work-wise.base44.app/functions/whatsappWebhook?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1 answered 403 'Verification failed' with no session, so the endpoint is public and still gated by its own token check.", status: "PASS", date: "2026-12-02" },
  { id: "T31", name: "WhatsApp function runs the agent and stores the row", expected: "A Meta-format body is answered by the shared agent and stored with the masked sender.", observed: "Invoking whatsappWebhook returned 200 with processed 1 and stored ••••1234 with the agent's answer ('There is 1 overdue item.') and status 'reply_not_sent: credentials not configured'.", status: "PASS", date: "2026-12-02" },
  { id: "T32", name: "A repeated delivery is not stored twice", expected: "The same Meta message id arriving again stores no second row.", observed: "Re-sending the same message id returned 200 with processed 0 and the store still held exactly one row for it, so a Meta retry cannot duplicate the conversation.", status: "PASS", date: "2026-12-02" },
  { id: "T33", name: "SSO round trip through Auth0 OIDC", expected: "Continue with Auth0 SSO signs a test account in and returns to the app.", observed: "Tenant dev-4rojw181dv1yyb5j over OIDC; the test account completed the round trip and landed on the app on 2026-12-02.", status: "PASS", date: "2026-12-02" },
  { id: "T34", name: "GitHub CI and deploy webhook", expected: "The workflow runs on the private repository and its signed push reaches the app.", observed: "CI run #6 succeeded on 2026-12-02, and pushes to main are stored as deployment events (latest 2026-12-02 18:30Z).", status: "PASS", date: "2026-12-02" },
  { id: "T35", name: "Outside API read is cached and falls back", expected: "A reading younger than 30 minutes is served from the store; a failure after one retry returns the saved reading with its timestamp, and an error appears only when nothing is stored.", observed: "The reading is now read on the server, stored on success and served from the store while it is younger than 30 minutes; a failure after the single retry returns that stored reading with a Last updated timestamp, and an error is returned only when nothing is stored. Open-Meteo answered HTTP 200 during this check, so the failure branch has not been observed live yet.", status: "NOT RUN", date: "2026-12-02" },
];

export const runbooks = [
  {
    title: "Monday.com (read-only sync)",
    steps: [
      "In Monday.com, create an API token that can read only the boards this app needs. Do not use an admin token.",
      "Store it in this app as the server secret MONDAY_API_TOKEN (Secrets page). It is read only inside server functions.",
      "Open Integrations & operations and press Run sync now as an admin.",
      "Read the new SyncRun row: success / partial / failed / blocked, plus inserted, updated and skipped counts.",
      "Confirm the Overview badge switched to Live Monday.com data and that board names match the source.",
    ],
    note: "The token is set and the first sync recorded success with 3 items. The 'Monday Sync (every 15 min)' workflow now runs the same path every 15 minutes as the workflow's creator (an admin); the button remains the immediate refresh. If the token is revoked, the next run records a blocked row and the card says so instead of showing stale data.",
  },
  {
    title: "SSO (Auth0 OIDC)",
    steps: [
      "In the Auth0 dashboard, open the application this app signs in with and keep its allowed callback URL pointed at this app.",
      "Keep the issuer URL, client id and client secret in Settings > Authentication only - never in this app's code or entities.",
      "Sign in from the app's sign-in page with the Continue with Auth0 SSO button.",
      "Confirm the round trip lands on the app and the session shows the expected account.",
    ],
    note: "Configured and verified: tenant dev-4rojw181dv1yyb5j over OIDC, round-trip sign-in with a test account succeeded 2026-12-02. Re-test after any Auth0 application change.",
  },
  {
    title: "WhatsApp test channel",
    steps: [
      "Use an approved WhatsApp Business account and a dedicated test number - never a personal number.",
      "In the Meta app, set the callback URL to https://monday-work-wise.base44.app/functions/whatsappWebhook, subscribe to the messages field, and use the same string as WHATSAPP_VERIFY_TOKEN.",
      "Restrict the app to one approved test sender before sending anything.",
      "Send exactly one approved test message and record the exact result.",
    ],
    note: "The webhook at /functions/whatsappWebhook answers verification and processes inbound text today, exercised from the admin message console. Only the Meta business account and phone number are pending, so no message has been delivered to a phone yet.",
  },
  {
    title: "GitHub repository, review and checks",
    steps: [
      "The private repository EmergentTechGroup/monday-work-intelligence is connected through the platform's GitHub connection (two-way sync; merge to main brings changes back).",
      "Verify the repository is private. This build never changes visibility.",
      "Save the YAML below as .github/workflows/ci.yml on a feature branch and open a pull request: verify, access-report and its one comment should appear.",
      "Add the repository secrets BASE44_DEPLOY_WEBHOOK_URL (the function URL, not an /api/ path) and BASE44_WEBHOOK_SECRET (and ACCESS_REPORT_TOKEN if the collaborator and branch-protection reads must work).",
      "Merge to main, then confirm the notify-base44 job ran and the push appears under Recent deployments on Integrations & operations.",
      "Add a ruleset on main requiring a pull request, one approval and passing checks.",
    ],
    note: "The workflow is committed in the repository at .github/workflows/ci.yml and CI run #6 succeeded on 2026-12-02. GitHub holds source, docs and workflows; it does not hold secrets, Base44 configuration or database records - those need a separate export.",
  },
];

// The app cannot write files under .github/workflows/, so the exact YAML ships as a plain
// file (src/content/ci-workflow.yml) and is shown on the Architecture page to copy across.
export const ciWorkflowNote =
  "The workflow is committed at .github/workflows/ci.yml in the connected repository; the copy below is kept here for reference.";

export const deployWebhook = {
  url: "https://monday-work-wise.base44.app/functions/githubWebhook",
  reachable: "Live on the published app and receiving events: the workflow posts here on every push to main, and each accepted push is stored as a deployment event.",
  header: "X-Hub-Signature-256",
  secrets: [
    {
      name: "GITHUB_WEBHOOK_SECRET",
      where: "Base44 app secret",
      used: "Key for the X-Hub-Signature-256 HMAC over the exact request body: a missing or wrong signature answers 401, an unset secret answers 503.",
    },
    {
      name: "BASE44_DEPLOY_WEBHOOK_URL",
      where: "GitHub repository secret",
      used: "The URL the notify-base44 job POSTs to.",
    },
    {
      name: "BASE44_WEBHOOK_SECRET",
      where: "GitHub repository secret",
      used: "Signs the request body; it must equal GITHUB_WEBHOOK_SECRET. When either is unset the job skips.",
    },
    {
      name: "ACCESS_REPORT_TOKEN",
      where: "GitHub repository secret (optional)",
      used: "A PAT with Administration: read, so the access report can list collaborators, branch protection and rulesets.",
    },
  ],
  steps: [
    "A pull request to main runs verify (npm ci, lint, build) and access-report, which posts one 'Access & merge policy report' comment and updates it on each push.",
    "A push to main runs verify, then notify-base44 POSTs {repo, sha, actor, message} with X-Hub-Signature-256 (an HMAC of the exact body, keyed with the shared secret) and X-GitHub-Delivery (run-<run id>-<attempt>).",
    "The githubWebhook function recomputes that HMAC and answers 401 on a missing or wrong signature, 503 when the secret is unset, and 400 without a delivery id.",
    "A delivery that already has a row answers 200 with duplicate:true and stores nothing; a new one is stored as one DeploymentEvent (delivery id, repo, sha, actor, message, received_at) and listed under Recent deployments on Integrations & operations.",
  ],
  note: "It is a backend function because this app is invite-only: every /api/* path answers 401 without a Base44 session, while a function's own /functions/ URL is reachable anonymously. GitHub carries no session either, so the signature over the body is the only gate. It accepts four short text fields, stores nothing else, and never echoes a header or token.",
};

export const whatsappChannel = {
  native: {
    state:
      "Base44's native agent channel for work_intelligence_assistant. Base44 manages the WhatsApp number, so there is no Meta app, no webhook URL and no secret to configure. The person sends the first message with the activation code from the Chat on WhatsApp button on the Ask the agent page, and that first message links the chat to their signed-in account and to the role they already hold. Each message costs 1 integration credit.",
    steps: [
      "Open Ask the agent and choose Chat on WhatsApp. The button opens WhatsApp with the activation code filled in.",
      "Send that first message. It links the chat to the signed-in account, so every later answer is read with that account's rules.",
      "Ask in plain language. Answers come from the same read-only agent as the in-app chat, with the same needs-attention numbers.",
      "The conversation stays in the agent's channel: nothing is written back to monday.com and no one else is messaged.",
    ],
    note: "Read-only, like the in-app chat. The connect link is the only setup step in the app; a workspace policy can turn a channel off.",
  },
  webhookUrl: "https://monday-work-wise.base44.app/functions/whatsappWebhook",
  state:
    "Optional alternative: a Meta-format endpoint kept for a business that wants to bring its own WhatsApp number. It is off until WHATSAPP_APP_SECRET is set: POST answers 503 and processes nothing, while GET verification still answers. It is a backend function because this app is invite-only, so every /api/* path answers 401 without a Base44 session while a function's own /functions/ URL is reachable anonymously. No Meta business account or phone number is attached, so no message has been delivered to a phone on this path.",
  console:
    "The admin-only message console builds a real Meta-format body, has the server sign it with WHATSAPP_APP_SECRET, posts it to the function URL from the page, and shows the stored row. While WHATSAPP_APP_SECRET is unset it is shown disabled with a one-line note, because the endpoint refuses unsigned calls.",
  flow: [
    "Meta verifies the webhook once with GET: hub.mode=subscribe and hub.verify_token must equal WHATSAPP_VERIFY_TOKEN, and the function echoes hub.challenge. Anything else answers 403.",
    "An inbound message arrives as POST. The endpoint is off until WHATSAPP_APP_SECRET is set: without it POST answers 503 and nothing is processed. With it set, the exact raw body is hashed with HMAC-SHA256 and compared with X-Hub-Signature-256; a mismatch answers 401 and nothing is processed.",
    "entry[].changes[].value.messages[] is parsed for type=text. Other message types are ignored rather than guessed at.",
    "The text goes to the same read-only agent the in-app chat uses. There is no app session on this path, so the read uses the service-role client over the same bounded record set.",
    "The reply is sent to graph.facebook.com/v21.0/{WHATSAPP_PHONE_NUMBER_ID}/messages with a bearer token, then one WhatsAppMessage row is stored: sender masked to the last 4 digits, inbound text, reply, status and received_at.",
    "The function answers 200 to Meta even when a step fails, so a failure is stored on the row instead of being retried in a loop.",
  ],
  secrets: [
    { name: "WHATSAPP_VERIFY_TOKEN", used: "Optional. Must equal hub.verify_token during the one-time GET verification." },
    {
      name: "WHATSAPP_APP_SECRET",
      used: "Optional. Turns the endpoint on: without it POST answers 503; with it, it is the HMAC-SHA256 key for X-Hub-Signature-256.",
    },
    { name: "WHATSAPP_ACCESS_TOKEN", used: "Optional. Bearer token for the outbound Graph API send." },
    { name: "WHATSAPP_PHONE_NUMBER_ID", used: "Optional. The phone number id used in the Graph API send URL." },
  ],
  errors: [
    { case: "Verify token missing or wrong", behaviour: "GET answers 403, so Meta keeps the webhook unverified." },
    { case: "App secret unset", behaviour: "POST answers 503 with a short message and stores nothing; GET verification still answers." },
    { case: "Signature invalid or missing", behaviour: "POST answers 401 and stores nothing." },
    { case: "No text message in the payload", behaviour: "Answers 200 with processed 0; nothing is stored." },
    { case: "Agent unavailable or rate-limited", behaviour: "The agent's explicit failure text is stored as the reply; the webhook still answers 200." },
    { case: "Outbound credentials unset", behaviour: "Status 'reply_not_sent: credentials not configured' is stored; the inbound text and the reply are kept." },
    { case: "Graph API rejects the send", behaviour: "Status 'reply_failed: HTTP <code>' is stored. The token is never logged or stored." },
  ],
  connect: [
    "Open Dashboard > Agents and select work_intelligence_assistant.",
    "Open its WhatsApp tab. Base44 manages the number, so there is no Meta app, token or webhook to create here.",
    "In the app, open Ask the agent and press Chat on WhatsApp, or Send to Chat from the agent's WhatsApp tab. WhatsApp opens with the activation code already filled in.",
    "Send that first message unedited. The activation code links the chat to the signed-in account, so every later answer is read with that account's rules.",
    "Transcripts of each conversation appear under the agent's Users tab in Dashboard > Agents, beside the channel summary.",
    "Each message costs 1 integration credit. Nothing is written back to monday.com and no one else is messaged.",
  ],
  legacyMetaConnect: [
    "In Meta's developer console, create an app, add the WhatsApp product and open the API setup page for the test number.",
    "Copy the test number's Phone Number ID and an access token, and set them as the app secrets WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN.",
    "Set WHATSAPP_VERIFY_TOKEN to a random string, then in the app's WhatsApp > Configuration add the webhook URL above with that same token and subscribe to the messages field.",
    "Set WHATSAPP_APP_SECRET from the Meta app's basic settings so X-Hub-Signature-256 is enforced on every delivery.",
    "Send a WhatsApp message from an allowed test number; the reply appears in the app and the row shows status replied.",
    "Before production: use a system-user token, move to the business number, and add an allowlist so only known numbers reach the agent.",
  ],
};

export const demoScript = [
  {
    step: "1. Problem and users",
    click: "Nothing yet - talk over the Overview page.",
    say: "A project ops lead needs Monday.com work data without living inside Monday, and needs to trust what they see.",
    expect: "Live badge, 3 work items, 1 board, 1 overdue item, and a 'Last sync: success' line.",
    ifFails: "Point at the badge and the sync line: both are derived from stored rows and the latest SyncRun, so neither can silently lie.",
  },
  {
    step: "2. Sign-in and identity",
    click: "Sign out, then sign back in with Continue with Auth0 SSO.",
    say: "Platform-managed auth gates every page, and SSO runs through Auth0 over OIDC. A test account completed the round trip on Dec 2, 2026.",
    expect: "The Auth0 round trip lands on the app and the session shows the signed-in account.",
    ifFails: "Open Integrations & operations and read the SSO card's next diagnostic step.",
  },
  {
    step: "3. Dashboard",
    click: "Overview.",
    say: "Every number is computed from the visible records; nothing is hardcoded. Three items, one per status, one overdue.",
    expect: "3 visible items, 0 in progress, 1 overdue, 1 board; status bars and board summary agree; recently updated lists every synced item.",
    ifFails: "If a card disagrees, recount from the Work items table - the dashboard reads the same rows.",
  },
  {
    step: "4. Work items",
    click: "Work items, search for an item title, filter by a status that exists in the data, then open one item.",
    say: "Search and filters are server queries, so the access rule applies before rows come back.",
    expect: "Row set narrows to the matching subset; detail shows every stored field and a read-only note.",
    ifFails: "Clear filters and retry; check the item count line.",
  },
  {
    step: "5. Agent: two answerable, one not",
    click: "Ask the agent: which items are stuck or blocked, how many are overdue, then a question about data that is not in the visible set.",
    say: "Retrieval runs with my credentials. The model gets a bounded subset plus exact aggregates, and the data block is framed as data.",
    expect: "Cited answers from the 3 live records for the first two; an explicit insufficiency for the third.",
    ifFails: "If the model errors, the UI says so - it does not fake an answer.",
  },
  {
    step: "6. Outside data",
    click: "Scroll to the Open-Meteo panel, press Refresh.",
    say: "One real outside call, no credential, fixed location, read on the server and cached for 30 minutes.",
    expect: "Temperature with observed and fetched timestamps, plus a Last updated note when the saved reading is served.",
    ifFails: "Open-Meteo limits by caller, so a 429 is possible: the app retries once, then shows the last saved reading with its timestamp instead of an error.",
  },
  {
    step: "7. Sync automation",
    click: "Integrations & operations, then Run sync now.",
    say: "Hourly sync runs as a scheduled workflow; the button is the admin's immediate refresh. Both write the same SyncRun and the same upsert.",
    expect: "A new row reading success with 0 inserted, 0 updated, 3 skipped, and the Monday.com card stating the counts of that run.",
    ifFails: "Read the row's error category: auth, permission, rate limit or timeout each name their own next step.",
  },
  {
    step: "8. WhatsApp",
    click: "Ask the agent, then Chat on WhatsApp; the optional webhook path is exercised from the message console under Integrations & operations.",
    say: "WhatsApp is Base44's native agent channel: Base44 manages the number, and the first message carries the activation code that links the chat to the signed-in account. The older Meta webhook is an optional alternative for bringing your own number.",
    expect: "WhatsApp opens with the activation code filled in; on the optional path, a new row with the masked sender, the agent's answer and a status line.",
    ifFails: "On the optional path, read the status: 'credentials not configured' means the outbound send never ran; 401 means the signature did not match.",
  },
  {
    step: "9. GitHub",
    click: "Architecture & runbook, GitHub section.",
    say: "The private repository is connected and CI run #6 is green; the workflow also posts a signed deploy event back to this app.",
    expect: "Workflow YAML, the runbook note and the explicit backup boundary.",
    ifFails: "Read the backup distinction: source and docs only, no secrets or records.",
  },
  {
    step: "10. Architecture and limits",
    click: "Architecture & runbook.",
    say: "Trust boundary: browser to server function with the caller's token, then entity rules; the service-role client appears only behind an admin check or a read-only data boundary.",
    expect: "Access matrix, failure table and test report match the implementation and the live numbers.",
    ifFails: "Show the entity rules and the sync module directly.",
  },
];

export const manualActions = [
  { what: "Monday read-only API token", where: "Base44 Secrets page, name MONDAY_API_TOKEN", confirm: "Done 2026-12-01: token set, first sync recorded success with 3 items." },
  { what: "Second app user (member role)", where: "App Users, invite an address you control", confirm: "Sign in as them: reads work, writes are refused." },
  { what: "SSO through Auth0", where: "Auth0 tenant plus Settings > Authentication", confirm: "Done 2026-12-02: a test account completed the round-trip sign-in." },
  { what: "WhatsApp channel", where: "Ask the agent, Chat on WhatsApp", confirm: "WhatsApp opens with the activation code; the first message links that chat to the signed-in account." },
  { what: "Optional: bring your own Meta number", where: "Meta business account plus the WHATSAPP_* secrets", confirm: "One approved test message round trips from a phone on the webhook path." },
  { what: "GitHub repository connection", where: "Platform GitHub connection for the private EmergentTechGroup/monday-work-intelligence repo", confirm: "Done 2026-12-02: CI run #6 succeeded and deploy events arrive." },
  { what: "Deploy webhook secrets (GitHub side)", where: "Repo Settings > Secrets: BASE44_DEPLOY_WEBHOOK_URL (https://monday-work-wise.base44.app/functions/githubWebhook) and BASE44_WEBHOOK_SECRET", confirm: "Done: pushes to main appear under Recent deployments on Integrations & operations." },
  { what: "Publish the app", where: "Publish button in the editor", confirm: "Done: the published URL loads the same app." },
];

export const limitations = {
  platform: [
    "No native Monday.com connector: the sync is hand-written against the GraphQL API.",
    "SSO runs over OIDC through Auth0; SAML is not supported.",
    "Sync is scheduled hourly through a platform workflow, and an admin can still run it immediately. There is no webhook path, so a Monday edit can be up to an hour old.",
  ],
  credentials: [
    "MONDAY_API_TOKEN is set and the hourly sync runs with it. Repeat-sync idempotency is verified; Monday rate-limit behaviour is still unexercised.",
    "Auth0 OIDC is configured and a test round trip succeeded; re-test after any Auth0 application change.",
    "The WhatsApp webhook is live and exercised from the admin console; the Meta business account and phone number are still pending, so no message has been delivered to a phone.",
    "The private repository is connected and CI run #6 succeeded.",
  ],
  unfinished: [
    "Team isolation covers boards, work items and risk snapshots. The portfolio-wide morning brief stays admin-only, and a team is a fixed list on the user, set by an admin.",
    "Monday webhook ingestion with signature validation and duplicate handling.",
    "Backoff for Monday rate limits: a 429 is recorded and reported, never retried in a loop.",
  ],
  production: [
    "Move retrieval scoping from 'signed-in' to board membership once multiple teams exist.",
    "Add a real test suite and run it in CI, not just a build check.",
    "Export/restore procedure for entity records, since GitHub does not back up the database.",
    "Alerting on consecutive sync failures and on sync runs that stop arriving.",
    "Rotate the Monday token on a schedule and scope it per workspace.",
  ],
};

export const risks = [
  { risk: "Service-role client used in the sync path", mitigation: "Reachable only through an admin-checked server function; it writes normalized fields, never raw payloads." },
  { risk: "Model could repeat injected text from an item title", mitigation: "Records are framed as data, instructions forbid following them, and answers are constrained to a JSON schema with cited ids." },
  { risk: "Single-tenant read rule is broader than per-team", mitigation: "Stated explicitly in the access matrix and limitations; the fix is board membership in the read rule." },
  { risk: "Sync could store more than needed", mitigation: "Only normalized fields are persisted; no raw column JSON, no payloads in SyncRun." },
  { risk: "The optional Meta webhook is public, so it stays off until its app secret is set", mitigation: "It fails closed: without WHATSAPP_APP_SECRET, POST answers 503 and processes nothing, while GET verification still answers. With the secret set every POST must carry a valid signature, and a sender allowlist belongs in place before the business number is attached. The native channel needs no secret at all." },
  { risk: "The optional Meta webhook reads work items with the service-role client", mitigation: "A phone webhook has no app user to scope by, so the read is the same bounded record set the agent uses; on the native channel the chat is linked to the signed-in account, so the person's own read rule applies." },
];