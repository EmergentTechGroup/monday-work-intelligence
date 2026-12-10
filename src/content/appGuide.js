// Content for the runbook page's new sections: what the app does, the attention rule,
// outside data, the system diagram, API calls, secrets, known limits and how to verify.

export const appSummary = {
  briefing:
    "The weekly briefing answers one question in five lines: how much work is open, how much needs a person, which items are at risk, and who to nudge first. It is built from the same numbers the Today page shows, so the briefing and the dashboard can never disagree.",
  flow: [
    {
      step: "Today shows what needs attention",
      detail:
        "Every open item that matches a reason is listed, highest score first, with a plain sentence such as due three days ago and not done.",
    },
    {
      step: "An item opens in a panel",
      detail:
        "The panel adds delivery from recent commit messages and outside context for the due date, then offers a nudge draft to copy.",
    },
    {
      step: "Ask the agent",
      detail:
        "The same questions work in the app and on WhatsApp, answered from the records the caller may read and citing the items used. WhatsApp is Base44's native agent channel: the person sends the first message with the activation code from Chat on WhatsApp, which links that chat to their signed-in account.",
    },
    {
      step: "Drafts to copy",
      detail:
        "The briefing and every nudge are drafts. Nothing is written back to monday.com and no message is sent to anyone.",
    },
  ],
};

export const freshData =
  "Fresh data: one scheduled workflow is the only thing that syncs. Monday Sync (every 15 min) runs every 15 minutes in America/New_York with no end date and posts to the app's own sync route. An admin can press Refresh data on Today to run the same sync immediately; it is disabled while a run is in flight and shows the result. Nothing starts a sync when a page opens, mounts or loads a route: every page only reads stored WorkItem, Board and SyncRun rows, so the headline stays stable until the next scheduled run or an admin refresh.";

export const attentionRules = {
  intro:
    "One rule, computed in code rather than by the model: an item needs attention when it is not Done and at least one reason applies. Each reason adds to a score; the list is sorted by score and then by the earliest due date.",
  rows: [
    { reason: "Overdue", when: "The due date is before today and the item is not Done.", score: "50, plus 1 per day late up to 20" },
    { reason: "Blocked", when: "The status is Blocked.", score: "40" },
    { reason: "Stuck", when: "The status is Stuck.", score: "35" },
    { reason: "Due today", when: "The due date is today.", score: "30" },
    { reason: "Due within 3 days", when: "The due date is one to three days away.", score: "15" },
    { reason: "No owner", when: "The status is In progress and no owner is set.", score: "10" },
  ],
  shared: [
    "Today ranks the list with these reasons and shows each one as a sentence.",
    "Overview counts the same set for its needs attention card.",
    "The agent receives the computed list and a per-owner count of at-risk items, so its answers and the dashboard agree.",
    "Copy all nudges groups the same rows by owner and makes no model call.",
  ],
};

export const outsideData = {
  intro:
    "Two public sources, no keys and no credits, read on the server and cached so the pages stay fast. A failure is isolated: it is reported with a category and never stops the rest of the page from working.",
  sources: [
    {
      source: "Nager.Date public holidays",
      call: "GET https://date.nager.at/api/v3/PublicHolidays/{year}/US",
      cache: "24 hours",
      used: "This week strip and the item panel's due-date check.",
    },
    {
      source: "Open-Meteo daily forecast",
      call: "GET https://api.open-meteo.com/v1/forecast",
      cache: "30 minutes",
      used: "This week strip and the forecast warning for outdoor work.",
    },
    {
      source: "National Weather Service",
      call: "Only after Open-Meteo answers 429",
      cache: "30 minutes",
      used: "Keeps a forecast available when the shared address is rate limited.",
    },
  ],
  facts: [
    "Both reads run in the outsideContext backend function: the app's own runtime is refused by Open-Meteo, while the function reaches both providers.",
    "The location is one constant: New York, 40.71 / -74.01, America/New_York. Changing it in one place changes the strip, the panel and the warnings.",
    "Each request times out after 8 seconds. Holidays are cached for 24 hours, the forecast for 30 minutes.",
    "Weather is matched to items by name: an item whose title or board contains site, field, install, roof, delivery, outdoor, event or inspection shows the forecast for its due date.",
    "A warning chip appears when rain chance is 60% or more or wind is 40 km/h or more.",
    "A due date on a weekend or a US public holiday reads: plan for the day before.",
  ],
  failures: [
    {
      case: "Rate limited (429)",
      category: "rate_limit",
      behaviour: "The forecast falls back to the National Weather Service; if both fail the strip shows a dash and the panel says outside data could not be loaded.",
    },
    {
      case: "No answer within 8 seconds",
      category: "timeout",
      behaviour: "Reported with the category; the strip shows a dash and the rest of the page keeps working.",
    },
    {
      case: "Unexpected payload",
      category: "malformed_response",
      behaviour: "Treated as a failure rather than a guess; nothing partial is rendered.",
    },
  ],
};

export const diagramTracks = [
  {
    title: "Sign-in",
    nodes: ["Browser", "Auth0 OIDC", "App session", "Entity read rules"],
    note: "Every page sits behind sign-in; the read rule decides which records exist for the caller before any app code sees them.",
  },
  {
    title: "Work data",
    nodes: ["monday.com GraphQL", "Sync: scheduled every 15 minutes, or the admin button", "Board + WorkItem", "Today, Work items, Overview"],
    note: "The app only reads. Upsert on the external item id, changed fields rewritten each run, one SyncRun recorded per attempt.",
  },
  {
    title: "Outside data",
    nodes: ["getOutsideContext", "Nager.Date holidays", "Open-Meteo forecast", "Today strip + item panel"],
    note: "One backend function, two providers, cached, and every failure categorised.",
  },
  {
    title: "Delivery",
    nodes: ["GitHub Actions", "githubWebhook", "DeploymentEvent", "Item panel delivery"],
    note: "Matched to an item by name or external id inside the commit message.",
  },
  {
    title: "Briefing",
    nodes: ["Today", "Ask the agent: weekly briefing", "Computed briefing + nudges", "Copy draft"],
    note: "The briefing text is built from the computed numbers, not written by the model.",
  },
  {
    title: "Agent",
    nodes: ["Ask the agent, or WhatsApp", "askWorkAgent / workAgent", "Model gateway", "Cited answer"],
    note: "Retrieval uses the caller's read rule, on the page and on WhatsApp alike: the native channel links the chat to the signed-in account, so the team read rule decides the record set there too.",
  },
];

export const apiCalls = [
  {
    call: "monday.com GraphQL",
    endpoint: "https://api.monday.com/v2",
    caller: "Sync server function and the 15-minute workflow",
    credential: "MONDAY_API_TOKEN, server side; the app only reads",
    limit: "12 second timeout; rate limits are reported, never retried in a loop",
  },
  {
    call: "Open-Meteo forecast",
    endpoint: "https://api.open-meteo.com/v1/forecast",
    caller: "outsideContext function",
    credential: "None",
    limit: "8 second timeout, 30 minute cache",
  },
  {
    call: "Nager.Date holidays",
    endpoint: "https://date.nager.at/api/v3/PublicHolidays/{year}/US",
    caller: "outsideContext function",
    credential: "None",
    limit: "8 second timeout, 24 hour cache",
  },
  {
    call: "National Weather Service",
    endpoint: "https://api.weather.gov",
    caller: "outsideContext function, only after a 429",
    credential: "None",
    limit: "Same timeout and cache as the forecast",
  },
  {
    call: "Model gateway",
    endpoint: "InvokeLLM, called from askWorkAgent",
    caller: "Server function only",
    credential: "Platform credits",
    limit: "JSON response schema, 2000 character clip, cited ids only",
  },
  {
    call: "Tavus video conversation",
    endpoint: "https://tavusapi.com/v2/conversations",
    caller: "createAvatarSession and endAvatarSession functions, signed-in callers only",
    credential: "TAVUS_API_KEY, server side",
    limit: "One session per person per minute; the key never reaches the browser",
  },
  {
    call: "Briefing email",
    endpoint: "SendEmail integration, called from the Monday briefing route",
    caller: "Monday Briefing workflow or an admin, sent to admins only",
    credential: "Platform credits",
    limit: "One row per admin; a send counts only when SendEmail confirms success",
  },
  {
    call: "Morning brief speech",
    endpoint: "GenerateSpeech integration, called from createMorningBrief",
    caller: "Morning Brief workflow, admin-only result",
    credential: "Platform credits",
    limit: "Turns the written brief into audio; the brief text itself comes from the computed numbers",
  },
  {
    call: "Plan extraction",
    endpoint: "ExtractDataFromUploadedFile integration, called from the plan import server code",
    caller: "Import a plan, after a verified upload by a signed-in user",
    credential: "Platform credits",
    limit: "The result is shown as reviewable rows before any proposed items are stored",
  },
];

export const apiCallsNote =
  "The browser never calls a third party directly. Every external call is made by server code, so no token or key is ever in the page, and the answer to the browser holds only what the page renders.";

export const secretRows = [
  { name: "MONDAY_API_TOKEN", purpose: "Read-only monday.com sync.", read: "Sync server function only." },
  { name: "GITHUB_WEBHOOK_SECRET", purpose: "Key for the X-Hub-Signature-256 HMAC over the deploy body; a missing or wrong signature is refused.", read: "githubWebhook function." },
  { name: "sso_client_id, sso_client_secret, sso_discovery_url, sso_scope", purpose: "Auth0 OIDC sign-in, managed in Settings > Authentication.", read: "Platform sign-in only; never app code." },
];

export const secretsNote =
  "No page, entity or log holds a secret value. The operations page reports only whether each one exists, and no secret is ever read in the browser.";

export const knownLimits = [
  {
    limit: "WhatsApp is Base44's native agent channel",
    meaning: "Base44 manages the number, so there is no Meta app, webhook URL or secret to configure. The person sends the first message with the activation code from Chat on WhatsApp, which links that chat to their signed-in account.",
    where: "Ask the agent, Chat on WhatsApp; the readiness row states the same.",
  },
  {
    limit: "The CI workflow reports merge rules; GitHub enforces them",
    meaning: "The access report lists collaborators, branch protection and rulesets but cannot change them. The main-protection ruleset enforces them on main: a pull request with a passing Lint and build check, no force pushes and no branch deletion, with the Base44 Builder sync exempt.",
    where: "The access and merge report posted on each pull request.",
  },
  {
    limit: "The agent is read-only",
    meaning: "It has no write tool and never changes a record or a monday.com item.",
    where: "Ask the agent answers cite records; no action button appears.",
  },
  {
    limit: "The two agent files are kept identical by hand",
    meaning: "The app and the backend function cannot share a module, so one change has to be applied to both files.",
    where: "src/lib/workAgent.server.js and base44/shared/workAgent.js.",
  },
  {
    limit: "Deliveries are matched by name",
    meaning: "A commit links to an item only when the message contains the item's name or external id.",
    where: "The item panel's delivery section says matched by name in commit messages.",
  },
];

export const howToVerify = [
  {
    requirement: "Weekly briefing",
    where: "Today, the card at the top right",
    expect: "Generate briefing returns five lines, shows ready in seconds, and Copy briefing copies it.",
  },
  {
    requirement: "Items that need attention, with reasons",
    where: "Today, the list below the summary",
    expect: "Each row shows chips such as overdue 3 days plus a sentence, highest score first.",
  },
  {
    requirement: "Item panel with delivery and outside context",
    where: "Any Today card or any Work items row",
    expect: "A side panel with header, why it needs attention, delivery and outside context; Esc closes it.",
  },
  {
    requirement: "Nudges as drafts",
    where: "Item panel, Copy nudge; Today, Copy all nudges",
    expect: "Text lands on the clipboard and the note says drafts only, nothing is sent.",
  },
  {
    requirement: "Agent in the app",
    where: "Ask the agent",
    expect: "Three suggestion chips, cited answers, and records considered plus freshness under each answer.",
  },
  {
    requirement: "Agent on WhatsApp",
    where: "Ask the agent, Chat on WhatsApp",
    expect: "WhatsApp opens with the activation code; the first message links the chat to your signed-in account, and only then is that chat answered.",
  },
  {
    requirement: "Outside data",
    where: "Today, This week strip; item panel, Outside context",
    expect: "Five working days with holiday names and the forecast, plus a due-date warning where it applies.",
  },
  {
    requirement: "Live data provenance",
    where: "The badge in every page header",
    expect: "A skeleton while the boards load, then Live Monday.com data once a sync has stored boards.",
  },
  {
    requirement: "Sync and its history",
    where: "Integrations & operations",
    expect: "Run sync now writes a run; Sync history lists outcome, counts and any error category.",
  },
  {
    requirement: "Roles",
    where: "Base44 dashboard, App Users, plus Roles & access above",
    expect: "A member reads only their teams' work and is refused writes to synced work data; their own plan uploads stay editable.",
  },
  {
    requirement: "Deployments",
    where: "Integrations & operations, Recent deployments",
    expect: "The latest push with sha, actor, message and time.",
  },
  {
    requirement: "Loading, empty and error states",
    where: "Any list",
    expect: "Skeletons while loading, a next step when empty, and Retry when a read fails.",
  },
];
export const pagesIntro =
  "Seven pages sit in the sidebar, in this order. People and roles are managed in the Base44 dashboard under App Users; the app has no Users page, and /users returns to Overview.";

export const searchGuide = [
  "Search button in the top bar, or Cmd+K (Ctrl+K on Windows and Linux): one palette over the pages, the sections of this Architecture & runbook page, and your work items. Choosing a section opens this page at that section.",
  "Search this page, at the top of this page: filters the sections as you type, shows how many match, and highlights the matched words.",
];

export const scheduleRows = [
  {
    workflow: "Monday Sync (every 15 min)",
    when: "Every 15 minutes, America/New_York",
    does: "Calls /api/sync-monday: the read-only sync of boards and items, recorded as one SyncRun.",
  },
  {
    workflow: "Risk Radar Snapshot",
    when: "Daily at 7:00 AM, America/New_York",
    does: "Calls /api/risk-snapshot: rebuilds the risk radar for each board.",
  },
  {
    workflow: "Morning Brief",
    when: "Daily at 7:05 AM, America/New_York",
    does: "Calls /api/morning-brief: writes and voices the morning brief, which stays admin-only.",
  },
  {
    workflow: "Monday Briefing",
    when: "Mondays at 8:00 AM, America/New_York",
    does: "Calls /api/monday-briefing: emails the headline and top five items to admins and stores a BriefingRun.",
  },
  {
    workflow: "Record Publish",
    when: "When the app is published",
    does: "Calls /api/record-publish: stores a deployment event shown under Recent deployments.",
  },
];
