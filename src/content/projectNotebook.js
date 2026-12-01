// The durable project notebook, kept in the app so it survives a session reset and
// travels with the source into GitHub. Statuses use the agreed labels only:
// PASS / FAIL / BLOCKED / NOT RUN / MOCKED.

export const buildInfo = {
  app: "Monday Work Intelligence",
  builtAt: "2026-12-01",
  purpose: "Base44 Solution Engineer interview demo",
  appUrl: "Not published yet",
  audience: "Solution Engineers and engineers evaluating an enterprise app platform",
};

export const scope = {
  goal:
    "A project operations lead signs in, reviews Monday.com-sourced work items, reads a dashboard computed from those records, and asks a read-only agent questions grounded in the records their account may read.",
  inScope: [
    "Responsive app shell with a permanent data-provenance badge",
    "Synthetic Monday-style dataset, clearly labelled as demo data",
    "Dashboard metrics computed from visible records",
    "Searchable, filterable, sortable work items with a detail view",
    "Read-only AI agent with permission-filtered retrieval and an evaluation set",
    "One real outside API call (Open-Meteo, no credential)",
    "Admin operations view with truthful connection states and sync history",
    "Idempotent Monday sync path, blocked until a token exists",
  ],
  outOfScope: [
    "Writing back to Monday.com (no create/update calls to the source)",
    "WhatsApp delivery, Okta SSO round trip, GitHub workflow execution (all need external accounts or approvals)",
    "Per-team isolation across Monday workspaces",
    "Scheduled sync, webhook ingestion, pagination beyond 10 pages per board",
  ],
  assumptions: [
    "Base44 entity access rules are the enforcement point for data reads; the UI only reflects them.",
    "One app-wide data scope: every signed-in member sees the same boards. This is a single-tenant demo, not per-team isolation.",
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
    evidence: "No Monday connector exists on the platform, so the path is a server-side API token plus the hand-written GraphQL sync. One live sync stored 1 board and 3 items; 20 demo rows were removed afterwards.",
  },
  {
    area: "Okta SSO",
    status: "Requires my account or administrator action",
    evidence: "Manual OIDC configuration (not SAML); needs an Okta app and a tested round trip.",
  },
  {
    area: "WhatsApp channel",
    status: "Requires my account or administrator action",
    evidence: "Agent channel setup needs an approved WhatsApp Business account and a test number.",
  },
  {
    area: "GitHub sync & Actions",
    status: "Requires my account or administrator action",
    evidence: "Repository B44 exists on the user's account; connecting it from this session was not performed, so no workflow has run.",
  },
  {
    area: "Security scan / logs",
    status: "Unknown; needs investigation",
    evidence: "Dashboard pages exist (Security, Logs); neither has been run for this build.",
  },
];

export const accessMatrix = [
  {
    capability: "Read boards, work items, sync history",
    admin: "Yes",
    member: "Yes - every demo board (single-tenant demo)",
    viewer: "Signed-in member, read-only",
    mechanism: "Entity read rule: role admin or user",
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
  "Board and WorkItem carry a data_source field ('demo' or 'monday_live') so synthetic and live rows can never be confused; the badge is derived from stored rows, not from a setting.",
  "Sync upserts on the stable external item id. A repeat sync with unchanged timestamps counts as skipped, so nothing duplicates.",
  "An empty or partial API response writes a SyncRun and leaves local records untouched. The sync path contains no delete call.",
  "SyncRun stores counts plus a sanitized error category and one-line summary. Tokens and raw payloads are never persisted.",
  "IntegrationHealth stores where a credential lives and what manual step remains - never the credential.",
];

export const failureHandling = [
  { scenario: "Monday token missing", handling: "Sync writes a 'blocked' SyncRun with error_category not_configured and returns without touching data. Verified in the live app." },
  { scenario: "Monday auth rejected (401)", handling: "Categorised as auth; a fixed safe message is shown, never the response body." },
  { scenario: "Monday permission denied (403)", handling: "Categorised as permission; next step is to widen the token's board access, not the app's rules." },
  { scenario: "Monday rate limit (429) or complexity error", handling: "Categorised as rate_limit; the demo does not auto-retry, because a retry loop is worse than a clear failure." },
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
  { id: "F02", priority: "P0", title: "Synthetic dataset labelled as demo", acceptance: "20 items across 5 boards; every row data_source=demo; badge reads Demo data.", status: "PASS", evidence: "20 rows / 5 boards stored; every board row carried a DEMO chip. Superseded 2026-12-01: the demo rows were removed at the owner's request once live Monday data arrived." },
  { id: "F03", priority: "P0", title: "Dashboard metrics computed from visible records", acceptance: "Totals, status counts, overdue and per-board counts match a recomputation from the same rows.", status: "PASS", evidence: "Cards read 20 total, 6 in progress, 5 overdue, 5 boards; status bars sum to 20 (6+5+4+3+2)." },
  { id: "F04", priority: "P0", title: "Work item search, filter, sort, detail", acceptance: "Title search is case-insensitive; board/status/owner filters and three sorts change the row set.", status: "PASS", evidence: "Search 20 -> 1 -> 20; board deep link 4 rows; status filter 3 rows all Blocked with ?status=Blocked; title sort reordered the subset; detail route rendered." },
  { id: "F05", priority: "P0", title: "Loading, empty and error states", acceptance: "Each data surface has a visible state for slow, empty and failed reads.", status: "NOT RUN", evidence: "Empty state verified (0 rows plus the 'No items match these filters' message). Loading and failed-read states exist but were not observed." },
  { id: "F06", priority: "P0", title: "Read-only agent with permission-filtered retrieval", acceptance: "Answers cite records; out-of-scope and false-premise questions are refused or corrected.", status: "PASS", evidence: "Four evaluation questions passed with citations and a 20-record scope line." },
  { id: "F07", priority: "P0", title: "Entity access rules documented and enforced", acceptance: "A member cannot write; read rule allows any signed-in user.", status: "BLOCKED", evidence: "Rules declared and the access matrix documents them, but only one identity exists, so the member-write refusal is unverified." },
  { id: "F08", priority: "P1", title: "Real outside API call (Open-Meteo)", acceptance: "Panel shows a real fetch with source, observed and fetched timestamps; a failure is isolated.", status: "PASS", evidence: "Live read returned 11C at Tokyo with observed 19:00 UTC and a separate fetched timestamp." },
  { id: "F09", priority: "P1", title: "Monday sync path with idempotent upsert", acceptance: "Repeat sync creates no duplicates; blocked state recorded when no token exists.", status: "BLOCKED", evidence: "First live sync succeeded (1 board, 3 inserted, 0 updated). The repeat-sync no-duplicate check has not been run yet, so idempotency stays unverified." },
  { id: "F10", priority: "P1", title: "Sync status and safe failure reporting", acceptance: "SyncRun rows show outcome, counts, sanitized category and summary.", status: "PASS", evidence: "A live sync attempt wrote outcome=blocked, error_category=not_configured with a one-line summary and surfaced a toast." },
  { id: "F11", priority: "P2", title: "Okta SSO", acceptance: "Round-trip sign-in with a test account.", status: "BLOCKED", evidence: "Needs an Okta OIDC app and approval." },
  { id: "F12", priority: "P2", title: "WhatsApp test channel", acceptance: "One approved inbound/outbound test message over the same agent path.", status: "BLOCKED", evidence: "Needs an approved WhatsApp Business account." },
  { id: "F13", priority: "P3", title: "GitHub private repo sync + PR checks", acceptance: "A pull request runs the workflow and reports a real result.", status: "BLOCKED", evidence: "Repository not connected from this session." },
  { id: "F14", priority: "P0", title: "In-app architecture, runbook and test report", acceptance: "Every claim on the page matches a configured state or a recorded test.", status: "PASS", evidence: "Page renders 8 tables from this module; blocked states match the operations view." },
];

export const tests = [
  { id: "T01", name: "App loads with no external credentials", expected: "Overview renders demo data and the Demo data badge.", observed: "Overview rendered 20 items and the DEMO DATA badge (demo dataset; replaced by live Monday data the same day).", status: "PASS", date: "2026-12-01" },
  { id: "T02", name: "Dashboard metrics match records", expected: "Totals equal a recomputation over the same visible rows.", observed: "20 / 6 / 5 / 5 with status bars summing to 20.", status: "PASS", date: "2026-12-01" },
  { id: "T03", name: "Title search, filters and sort", expected: "Search narrows rows; each filter changes the row set; clearing restores it; sort reorders.", observed: "Search 'auth': 20 -> 1 -> 20 on clear. Board deep link: 4 rows, one board. Status filter: 3 rows, all Blocked, URL ?status=Blocked. Title sort: Quote-to-cash first. Clear filters: 20 rows.", status: "PASS", date: "2026-12-01" },
  { id: "T04", name: "Item detail view", expected: "Detail shows stored fields and a read-only note.", observed: "Detail route rendered the item heading, all nine fields and the read-only note.", status: "PASS", date: "2026-12-01" },
  { id: "T05", name: "Outside API success", expected: "Temperature plus source and fetch timestamps appear.", observed: "11C, Tokyo fixed demo location, Open-Meteo source, observed and fetched times.", status: "PASS", date: "2026-12-01" },
  { id: "T06", name: "Outside API failure isolation", expected: "A failed call shows an isolated error and the rest of the page still works.", observed: "Not run - the live call succeeded; the error branch is implemented but unobserved.", status: "NOT RUN", date: "2026-12-01" },
  { id: "T07", name: "Agent answers a supported question", expected: "Grounded answer with cited item and board names.", observed: "Blocked-items and overdue-count questions answered with cited records and a 20-record scope line.", status: "PASS", date: "2026-12-01" },
  { id: "T08", name: "Agent refuses an unanswerable question", expected: "States that the data does not cover it; no invented record.", observed: "Refused the Contoso SSO question, flagged insufficient data, and corrected the false premise in the follow-up.", status: "PASS", date: "2026-12-01" },
  { id: "T09", name: "Sync with no token", expected: "Records a blocked SyncRun; no data change; no credential exposed.", observed: "Wrote outcome=blocked, category=not_configured; work item count unchanged; test record removed afterwards. Run before a token existed.", status: "PASS", date: "2026-12-01" },
  { id: "T10", name: "Repeat sync does not duplicate", expected: "Second run reports 0 inserts and no duplicate external ids.", observed: "First live sync inserted 3 items. A second run has not been executed yet.", status: "BLOCKED", date: "2026-12-01" },
  { id: "T11", name: "Second identity cannot write", expected: "A member's write attempt is refused by the entity rule.", observed: "Only one app user exists in this build.", status: "BLOCKED", date: "2026-12-01" },
  { id: "T12", name: "Mobile layout at 375px", expected: "No horizontal overflow; navigation reachable.", observed: "scrollWidth 375 vs clientWidth 375 on the overview.", status: "PASS", date: "2026-12-01" },
  { id: "T13", name: "Security scan", expected: "Scan run and findings reviewed.", observed: "Not run from this session.", status: "BLOCKED", date: "2026-12-01" },
  { id: "T14", name: "Empty state for a filter with no matches", expected: "Zero rows plus an explicit empty-state message.", observed: "0 rows and 'No items match these filters' rendered; clearing restored the full set.", status: "PASS", date: "2026-12-01" },
  { id: "T15", name: "Live Monday sync", expected: "The active board and its items are stored as monday_live rows with a success SyncRun.", observed: "21:13Z run: success, 1 board, 3 inserted, 0 updated, 0 skipped. Task 1 Not started / Task 2 Done / Task 3 Stuck, all on My first project. 20 demo items and 5 demo boards then deleted; 3 items and 1 board remain.", status: "PASS", date: "2026-12-01" },
];

export const runbooks = [
  {
    title: "Monday.com (read-only sync)",
    steps: [
      "In Monday.com, create an API token that can read only the boards this demo needs. Do not use an admin token.",
      "Store it in this app as the server secret MONDAY_API_TOKEN (Secrets page). It is read only inside server functions.",
      "Open Integrations & operations and press Run sync now as an admin.",
      "Read the new SyncRun row: success / partial / failed / blocked, plus inserted, updated and skipped counts.",
      "Confirm the Overview badge switched to Live Monday.com data and that board names match the source.",
    ],
    note: "No secret is set today, so pressing the button records a blocked run - that is the honest state, not a failure of the demo.",
  },
  {
    title: "Okta SSO (manual OIDC)",
    steps: [
      "In Okta, create an OIDC web application.",
      "Copy the callback/redirect URL shown in this app's Settings > Authentication into the Okta app.",
      "Enter the issuer URL, client id and client secret in Settings > Authentication (never in this app's code or entities).",
      "Sign in with a test Okta user and confirm the round trip lands on the app.",
    ],
    note: "Base44 supports manual OIDC, not SAML. Until a round trip is tested, the app reports SSO as blocked.",
  },
  {
    title: "WhatsApp test channel",
    steps: [
      "Use an approved WhatsApp Business account and a dedicated test number - never a personal number.",
      "Configure the channel for this app's agent in the platform agent settings and register the callback URL it shows.",
      "Restrict the demo to one approved test sender before sending anything.",
      "Send exactly one approved test message and record the exact result.",
    ],
    note: "Nothing is connected today, so no message can be sent. There is no mock send button, because a fake send is worse than an honest gap.",
  },
  {
    title: "GitHub repository, review and checks",
    steps: [
      "Connect the private B44 repository through the platform's GitHub connection (two-way sync; merge to main brings changes back).",
      "Verify the repository is private. This build never changes visibility.",
      "Add the workflow file below at .github/workflows/ci.yml on a feature branch and open a pull request.",
      "Confirm the checks actually ran; only then claim CI is active.",
      "Add a ruleset on main requiring a pull request, one approval and passing checks.",
    ],
    note: "GitHub holds source, docs and workflows. It does not hold secrets, Base44 configuration, or database records - those need a separate export.",
  },
];

export const ciWorkflow = `name: ci
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Install dependencies
        run: npm install --no-audit --no-fund
      - name: Build
        run: npm run build
      - name: Fail on committed credentials
        run: |
          if grep -rInE "(MONDAY_API_TOKEN|client_secret|api_key)[[:space:]]*[:=][[:space:]]*[\\"'][A-Za-z0-9_-]{12,}" src base44; then
            echo "Possible committed credential"; exit 1
          fi`;

export const demoScript = [
  {
    step: "1. Problem and users",
    click: "Nothing yet - talk over the Overview page.",
    say: "A project ops lead needs Monday.com work data without living inside Monday, and needs to trust what they see.",
    expect: "Demo data badge is visible immediately.",
    ifFails: "Point at the badge; it is derived from stored rows, so it cannot silently lie.",
  },
  {
    step: "2. Sign-in and identity",
    click: "Sign out, then sign back in.",
    say: "Platform-managed auth gates every page. Okta SSO is OIDC-only and not connected - it is listed as blocked, not implied.",
    expect: "Gated routes redirect to sign-in.",
    ifFails: "Open Integrations & operations and read the Okta row's manual step.",
  },
  {
    step: "3. Dashboard",
    click: "Overview.",
    say: "Every number is computed from the visible records; nothing is hardcoded.",
    expect: "Totals, status bars, board counts, recently updated, last sync.",
    ifFails: "Reload; if no sync row exists, the empty state is the honest answer.",
  },
  {
    step: "4. Work items",
    click: "Work items, search 'auth', then open an item.",
    say: "Search and filters are server queries, so the access rule applies before rows come back.",
    expect: "Row set changes; detail shows stored fields and a read-only note.",
    ifFails: "Clear filters and retry; check the item count line.",
  },
  {
    step: "5. Agent: two answerable, one not",
    click: "Ask the agent: blocked items, overdue count, then the Contoso SSO question.",
    say: "Retrieval runs with my credentials. The model gets a bounded subset plus exact aggregates, and the data block is framed as data.",
    expect: "Cited answers for the first two; an explicit insufficiency for the third.",
    ifFails: "If the model errors, the UI says so - it does not fake an answer.",
  },
  {
    step: "6. Outside data",
    click: "Scroll to the Open-Meteo panel, press Refresh.",
    say: "One real outside call, no credential, fixed demo location, fetch timestamp shown.",
    expect: "Temperature with observed and fetched timestamps.",
    ifFails: "An isolated error box appears; the rest of the page keeps working.",
  },
  {
    step: "7. WhatsApp",
    click: "Integrations & operations, WhatsApp row.",
    say: "Not connected. The channel needs an approved business account; nothing is sent and there is no fake send button.",
    expect: "State reads Not implemented with the manual step.",
    ifFails: "Explain the same read-only agent path the in-app chat uses.",
  },
  {
    step: "8. GitHub",
    click: "Architecture & runbook, GitHub section.",
    say: "The workflow file is ready; no repository is connected from this build, so CI is reported blocked.",
    expect: "Workflow YAML plus the explicit backup boundary.",
    ifFails: "Read the backup distinction: source and docs only, no secrets or records.",
  },
  {
    step: "9. Architecture",
    click: "Architecture & runbook.",
    say: "Trust boundary: browser -> server function (caller token) -> entity rules; the service-role client appears only where writes must happen.",
    expect: "Access matrix and failure table match the implementation.",
    ifFails: "Show the entity rules directly.",
  },
  {
    step: "10. Limits",
    click: "Architecture & runbook, Limitations.",
    say: "Single-tenant demo, manual sync only, no write-back; SSO, WhatsApp and GitHub are blocked on accounts.",
    expect: "Limitations list separates blocked, mocked and untested.",
    ifFails: "Nothing to recover - this is the honest closing slide.",
  },
];

export const manualActions = [
  { what: "Monday read-only API token", where: "Base44 Secrets page, name MONDAY_API_TOKEN", confirm: "Done 2026-12-01: token set, first sync recorded success with 3 items." },
  { what: "Second app user (member role)", where: "App Users, invite an address you control", confirm: "Sign in as them: reads work, writes are refused." },
  { what: "Okta OIDC application", where: "Okta admin console plus Settings > Authentication", confirm: "A test user completes the sign-in round trip." },
  { what: "WhatsApp test channel", where: "Platform agent channel settings", confirm: "One approved test message round trips." },
  { what: "GitHub repository connection", where: "Platform GitHub connection for the private B44 repo", confirm: "A pull request shows the workflow run." },
  { what: "Publish the app", where: "Publish button in the editor", confirm: "The published URL loads the same app." },
];

export const limitations = {
  platform: [
    "No native Monday.com connector: the sync is hand-written against the GraphQL API.",
    "Okta support is manual OIDC only, not SAML.",
    "No scheduled or event-driven sync in this build: sync is a manual admin action.",
  ],
  credentials: [
    "MONDAY_API_TOKEN is set and one live sync has run (3 items). Repeat-sync idempotency and rate-limit behaviour are still unexercised.",
    "No identity provider, so SSO is blocked rather than configured.",
    "No WhatsApp Business account, so the channel is not connected.",
    "No repository connected from this session, so CI is unverified.",
  ],
  unfinished: [
    "Per-team board isolation: today every signed-in member sees every demo board.",
    "Webhook ingestion with signature validation and duplicate handling.",
    "Scheduled sync and backoff for rate limits.",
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
];