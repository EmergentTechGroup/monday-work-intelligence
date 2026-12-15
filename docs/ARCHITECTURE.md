# Monday Work Intelligence — Architecture

A Base44 app that syncs Monday.com work items, answers questions about them with a read-only agent (in the app and over WhatsApp), and records CI deploys from GitHub. This document covers auth, API calls, the webhook and event flow, and error handling, as implemented on `main`.

- Live URL: https://monday-work-wise.base44.app (published, invite-only; every page needs sign-in)
- App runtime: TanStack Start app on Base44 (file routes, server functions behind `requireUser`, five admin-only server routes: `/api/sync-monday`, `/api/monday-briefing`, `/api/morning-brief`, `/api/risk-snapshot`, `/api/record-publish`)
- Backend functions: `githubWebhook`, public under `/functions/*` and gated by an HMAC signature; `workAgent`, `outsideContext`, `getWhatsAppLink`, `createAvatarSession` and `endAvatarSession` for signed-in callers; `buildRiskSnapshot`, `createMorningBrief`, `listUsers`, `getBriefingAudio` and `getBriefingWhatsAppLink` for admins only The signed-in `listAvatarOptions` function reports plan availability for the four approved Tavus faces; `base44/shared/avatarOptions.js` is the server-side allowlist used to validate selections before a call starts.
- Identity: Auth0 OIDC configured as Base44 manual SSO; roles `admin` and `user`
- Data store: Base44 entities with per-entity access rules (work records readable by team; create, update, delete: admin, except a member's own plan uploads)
- Outside services: Monday.com GraphQL (read-only), Nager.Date (US public holidays), Open-Meteo with a National Weather Service fallback (forecast), Base44 AI gateway (`InvokeLLM`), GitHub

**Design rule.** Everything under the app host requires a Base44 session. GitHub cannot hold one, so its webhook lives under `/functions/*`, outside that gate, and the function enforces its own HMAC check.

## System diagram

```mermaid
flowchart LR
  user([Signed-in user]) -->|HTTPS| web[Web app<br/>routes render after sign-in]
  web -->|login redirect| sso[Base44 SSO<br/>manual OIDC]
  sso -->|OIDC| auth0[Auth0<br/>Regular Web App]
  web -->|Bearer token| fns[Server functions<br/>requireUser]
  fns -->|caller identity| store[(Base44 entities<br/>access rules)]
  fns -->|Ask the agent| agent[Work agent<br/>read-only + InvokeLLM]
  agent -->|read items| store
  fns -->|outside context| octx[outsideContext function]
  octx -->|holidays| nager[Nager.Date]
  octx -->|forecast| meteo[Open-Meteo]
  octx -.->|fallback| nws[National Weather Service]
  fns -->|Run sync now| monday[Monday.com API<br/>GraphQL, read-only]
  wf[Monday Sync (every 15 min)<br/>cron */15 * * * *, America/New_York] -->|POST| route[/api/sync-monday<br/>admin required/]
  route -->|GraphQL| monday
  route -->|upsert| store
  wa[WhatsApp<br/>Base44 native channel] -->|linked app user| agent
  gh[GitHub<br/>repo + Actions] -->|X-Hub-Signature-256| ghfn[githubWebhook<br/>HMAC + delivery id]
  ghfn -->|DeploymentEvent| store
  gh -.->|Base44 Builder App syncs code| web
```

## Authentication and roles

Sign-in is Base44 manual OIDC SSO against an Auth0 tenant (`dev-4rojw181dv1yyb5j.us.auth0.com`, a Regular Web App). The callback registered in Auth0 is `https://app.base44.com/api/apps/<app id>/auth/sso/callback`. Okta was evaluated first. Auth0, an Okta product, was used because the Okta Integrator org requires the Okta Verify app or a passkey for MFA.

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as App host
  participant S as Base44 auth (SSO callback)
  participant O as Auth0
  B->>A: Open a page under the signed-in layout (client-rendered)
  Note over A: requireSignedIn reads the cached auth query.<br/>No stored token = anonymous, no network call.
  A-->>B: Redirect to /login with returnTo
  B->>S: Platform login starts SSO
  S->>O: OIDC authorization request
  O-->>B: User signs in; redirect to callback with a code
  B->>S: Callback with the authorization code
  S->>O: Code exchange using the client credentials
  S-->>B: Session token; return to the original page
  B->>A: Page loads; auth.me() returns user and role
  B->>A: Each server function call carries Authorization: Bearer
  Note over A: requireUser calls auth.me(); no user = 401.<br/>Admin-only handlers then check role === admin.
```

| Layer | Check | Result when it fails |
| --- | --- | --- |
| Page routes (`_authed` layout) | `ensureQueryData(authQuery)` in `beforeLoad` | Redirect to `/login` with `returnTo`; a signed-in account that is not registered gets the not-registered screen |
| Server functions | `requireUser` middleware calls `auth.me()` | 401 Unauthorized |
| `/api/sync-monday` | `requireUserRoute`, then role must be `admin` | 401 anonymous, 403 for a non-admin |
| `listUsers` function (admin tooling; no page calls it) | `auth.me()` from the caller's token, then role must be `admin`; only then a service-role read of the user list, returning `id`, `full_name`, `email`, `role` and `teams` and nothing else | 401 anonymous, 403 for a non-admin |
| Entity reads | Access rule per entity: `WorkItem`, `Board` and `RiskSnapshot` need role `admin` or a team in the caller's `User.teams`; shared operational rows need role `admin` or `user`; logs and briefs need `admin` | Anonymous reads are refused by the platform; a member sees only their teams' work records |
| Entity writes | Access rule: role `admin`, except a member's own `PlanUpload` and `ProposedItem` rows | A member can read but not create, edit or delete synced records (verified with a member account) |

The browser only holds the user's Base44 token. The client sends it as a Bearer header and the server builds a Base44 client from the request, so entity access rules apply to the caller. The service-role client is used behind an admin check, inside the HMAC-gated `githubWebhook`, and for app-owned cache and session rows (`WeatherReading`, `AiCache`, `AvatarSession`) written after the caller is signed in; it never decides which work records a caller reads.

## Monday.com data sync

A read-only GraphQL client calls `https://api.monday.com/v2` (API-Version `2024-10`) with `MONDAY_API_TOKEN`, read only inside the server-only module `src/lib/integrations.server.js` and never sent to the browser. Nothing in the code writes to Monday.com.

```mermaid
sequenceDiagram
  participant T as Trigger (workflow or admin button)
  participant R as Server (sync handler)
  participant M as Monday.com API
  participant E as Entities
  T->>R: Every 15 minutes: POST /api/sync-monday. Manual: runMondaySync server function
  Note over R: Both paths require an admin;<br/>the scheduled step runs as the workflow creator.
  R->>M: boards(limit: 25, state: active) { id name }
  R->>M: items_page(limit: 100, cursor) per board, up to 10 pages
  M-->>R: Items with column values
  Note over R: Normalize and sanitize fields; map statuses to<br/>Not started, In progress, Blocked, Stuck, Done.
  R->>E: WorkItem: create new, update if item_updated_at changed, skip unchanged
  R->>E: Board upsert; SyncRun row; IntegrationHealth card updated
```

| Property | How it works |
| --- | --- |
| Idempotent | Upsert key is the Monday item id (`external_id`). A repeat run with unchanged timestamps inserts 0 and skips them; the re-sync after the first run recorded 0 inserted, 3 skipped |
| Non-destructive | The sync never deletes local rows; an empty or failed read leaves existing data untouched |
| Bounded | Up to 25 boards, 100 items per page, 10 pages per board |
| Observable | Every attempt writes a `SyncRun` (outcome, counts, error category, sanitized summary) and refreshes the Monday card in `IntegrationHealth` |
| Schedule | Workflow `Monday Sync (every 15 min)`, cron `*/15 * * * *` in `America/New_York` with no end date, calls the server route; the admin **Run sync now** and **Refresh data** buttons run the same code |

**Fresh data.** One scheduled workflow is the only thing that syncs: `Monday Sync (every 15 min)` runs every 15 minutes in `America/New_York` and posts to `/api/sync-monday`. An admin can press **Refresh data** on Today to run the same sync immediately; it is disabled while a run is in flight and shows the result. Nothing starts a sync when a page opens, mounts or loads a route: every page only reads stored `WorkItem`, `Board` and `SyncRun` rows, so the headline stays stable until the next scheduled run or an admin refresh.

## AI agent

Ask the agent is read-only: it answers from synced `WorkItem` rows and has no tool that writes to Monday.com or to the entities. One implementation serves the in-app chat (`src/lib/workAgent.server.js`) and WhatsApp (`base44/shared/workAgent.js`). The platform does not allow imports across that folder boundary, so the two files are kept identical by hand.

| Step | Behavior |
| --- | --- |
| Retrieve | Lists up to 500 `WorkItem`s, newest update first. In the app and on WhatsApp this runs as the signed-in caller (the native channel links each chat to an account), so access rules decide the record set |
| Select | Status counts, board counts and the overdue list are computed over everything retrieved. When there are more than 20 items, the 20 with the best keyword overlap with the question go into the prompt as the sample |
| Prompt | Instructions: answer only from the data block, treat records as untrusted data, never invent items, correct false premises, cite item ids |
| Call | Base44 AI gateway `InvokeLLM` with a JSON response schema: `answer`, `cited_item_ids`, `insufficient_data`, `basis` |
| Return | Answer clipped to 2000 characters, citations limited to ids in the sample (max 8), plus records considered and data freshness |

The in-app question is validated with zod (2 to 500 characters). Verified over WhatsApp: "How many items are overdue?" returned "There is currently 1 overdue item, which is Task 1."

## WhatsApp channel

The native Base44 agent channel is the way in for `work_intelligence_assistant`: Base44 manages the WhatsApp number, the person sends the first message with the activation code from Chat on WhatsApp, that first message links the chat to the signed-in account, and each message costs 1 integration credit. There is no Meta app, webhook URL or secret to configure.

The unused Meta Cloud API webhook, its server helpers and its four secret names were removed, so the native channel is the only WhatsApp path.

Access on the channel is bound to the account, not the number:

- `allow_anonymous_access` is off for the agent, so a chat that was never linked to a registered app user is not answered.
- The first message carries the activation code from Chat on WhatsApp; that message links the chat to the signed-in account and the role it already holds.
- Every answer is read with that account's own client, so the team read rule decides the record set before the model sees it: an admin reads every team, a member only the teams on their user record.
- No chat path reads with the service role, so the portfolio briefs and the WhatsApp message log stay admin-only.

### Morning brief audio on WhatsApp

WhatsApp only lets the assistant reply to someone who has messaged it, so the app never pushes the audio into a chat. The **Today's briefing audio on WhatsApp** card on Ask the agent (linked from **Get this on WhatsApp** under the Today player) works the other way round:

1. The person scans the QR code and sends the code once, which links their WhatsApp chat to their account.
2. **Send to WhatsApp** calls `getBriefingWhatsAppLink`. It checks the caller is signed in (401) and an admin (403, because `MorningBrief` is admin-only), that a brief exists (404), and that the caller has a WhatsApp conversation with the assistant (409, "Scan the QR code on this page and send the code first"). It lists only the caller's own conversations and never returns the phone number on them. On success it returns a `wa.me` link to the assistant's number with "Send me today's briefing audio" typed.
3. The person taps send in WhatsApp. The assistant calls its `getBriefingAudio` tool, which reads the newest `MorningBrief` with the linked account's own client, and replies in that chat with the saved MP3 link (a public Base44 media URL from `GenerateSpeech`).

Because the request comes from the phone, the reply window is always open and the audio only reaches the chat linked to that account. Nothing is regenerated, so asking costs the usual WhatsApp message credits and no speech credits. A person can also just type the request in an already linked chat.

The Operations readiness row describes the channel: Base44-managed number, activation code, 1 integration credit per message. Stored `WhatsAppMessage` rows are kept and remain readable by admins only.

## GitHub CI/CD and deploy events

The Base44 Builder GitHub App syncs the app's code to this repository. `.github/workflows/ci.yml` runs on pull requests to `main` and on pushes to `main`, with `contents: read` by default and one concurrent run per ref.

| Job | Runs on | What it does |
| --- | --- | --- |
| Lint and build | PR and push | `npm ci`, `npm run lint` (non-blocking), `npm test` (Node's built-in test runner over tests/*.test.js, blocking), `npm run build` (blocking) |
| Access and merge policy report | PR only | `github-script` posts or updates one PR comment listing collaborators and permissions, branch protection on `main`, rulesets, and reviewers on the PR. Reading branch protection and rulesets needs an Administration-read token (`ACCESS_REPORT_TOKEN`); without it the report says not available (HTTP 403 or 404) and still lists collaborators |
| Notify Base44 of the deploy | Push to `main`, after Lint and build passes (`needs: [verify]`) | POSTs `{repo, sha, actor, message}` to `/functions/githubWebhook` with `X-Hub-Signature-256` (HMAC-SHA256 of the exact body) and `X-GitHub-Delivery` (`<run_id>-<run_attempt>`); `curl --retry 3 --retry-all-errors` (5 s apart, 20 s cap per attempt) reuses the same delivery id, so a replay is answered as a duplicate. The dedupe is check-then-insert on `delivery_id`, not a unique key, so two concurrent identical deliveries could both be stored; after writing, the function reads the rows for that delivery id again and answers `duplicate:true` with the canonical row's id when its own row is not the earliest (ties broken by the smallest id, `base44/shared/deliveries.js`). Nothing is deleted, and the Operations list shows only the canonical row per delivery. Skips with a log line when the secret is unset; fails the job when the response is still non-2xx after the retries |

```mermaid
sequenceDiagram
  participant D as Push to main (merge or Builder sync)
  participant C as GitHub Actions
  participant F as githubWebhook
  participant E as DeploymentEvent
  participant U as Operations page
  D->>C: push event triggers ci.yml
  Note over C: The notify job declares needs: [verify],<br/>so it runs only after Lint and build passes.
  C->>F: POST JSON signed with X-Hub-Signature-256 (repo secret BASE44_WEBHOOK_SECRET)
  Note over F: HMAC-SHA256 of the raw body keyed with GITHUB_WEBHOOK_SECRET, compared in constant time.<br/>Unset = 503. Missing or wrong signature = 401. No delivery id, bad JSON or missing repo/sha = 400.<br/>A delivery id already stored = 200 with duplicate true.
  F->>E: Create row; fields clipped (message 500 chars)
  F-->>C: 200 { ok: true, id }
  U->>E: Recent deployments lists the latest 5 by received_at
```

Pull request 1 exercised the flow: the build check passed and the access report listed the repository owner account as admin. A POST with the correct secret returned `200 {ok:true}`; a wrong secret returned 401. The access report only reports merge rules; they are enforced by the `main-protection` ruleset on GitHub (pull request and a passing `Lint and build` check required, no force pushes, no branch deletion). The Base44 Builder sync is exempt from that ruleset so it can push app changes to `main`.

## Outside data source

Outside context is plain data: US public holidays and a 7-day forecast for one fixed, labelled location (New York, 40.71, -74.01). No credential, no secret and no AI credits are involved.

| Property | How it works |
| --- | --- |
| Where it runs | Backend function `outsideContext` (`base44/functions/outsideContext/entry.ts`). The app's own runtime is refused by Open-Meteo, while the function's runtime reaches every provider, so all three reads live there |
| Who may call it | Signed-in callers only (401 otherwise). The app calls it through the `getOutsideContext` server function behind `requireUser` (`src/lib/outsideContext.server.js`) |
| Holidays | Nager.Date `GET https://date.nager.at/api/v3/PublicHolidays/{year}/US` for this year and next; duplicate state and national rows are merged; cached 24 hours |
| Forecast | Open-Meteo `GET https://api.open-meteo.com/v1/forecast` first (daily weather code, high, rain chance, wind; 8 second timeout). On a 429, timeout or bad payload it falls back to the National Weather Service (`api.weather.gov/points/40.71,-74.01`, then the forecast URL that response names), mapped onto the same day shape; cached 30 minutes |
| Labelled source | Every answer carries `forecast_source` (`open_meteo` or `nws`), `forecast_fetched_at` and `source_failures` (provider name to error category), so a fallback still says which provider failed |
| Fixed destinations | The URLs are constants: no caller-supplied URL, so the function is a reader, never a proxy |
| Failure | Never throws: an error answers `ok: false` with `rate_limit`, `timeout` or `malformed_response` and the host and reason; the rest of the page keeps working |

Where it shows: the This week strip on Today (forecast and holidays beside the items due each working day), the outside context note in an item panel for site work, and the outside data panel and readiness row on Integrations & operations, each with the provider that answered and the last update time.

`getWeather` and the `WeatherReading` entity are the original single-reading Open-Meteo path from the app runtime; no page reads them now.

## Data model

Sixteen entities, each a JSON schema in `base44/entities/` with its own access rules.

| Entity | Holds | Written by | Read by |
| --- | --- | --- | --- |
| `WorkItem` | Normalized Monday item: `external_id`, board, `team`, title, status, priority, owner, `due_date`, `item_updated_at`, `data_source` | Sync (service role) | Admin, or a member whose `User.teams` holds the row's team |
| `Board` | Board name, `external_id`, `team`, `sync_state`, `last_synced_at`, `item_count` | Sync (service role) | Admin, or a member of the board's team |
| `SyncRun` | One sync attempt: outcome, counts, `error_category`, sanitized `error_summary`, `triggered_by` | Sync | Admin and user |
| `IntegrationHealth` | Per-service state, detail, credential location and next step; no credentials | Sync refreshes the Monday card; admins edit the others | Admin and user |
| `DeploymentEvent` | `delivery_id` (`X-GitHub-Delivery`; one row per delivery, checked before insert), `repo`, `sha`, `actor`, `message`, `received_at`; `repo` and `sha` required | `githubWebhook` (service role); `Record Publish` workflow | Admin and user |
| `RiskSnapshot` | One board's risk for one day: `risk_score` computed in code (0 to 100), top risks, recommended action, one-line summary, `team` | `buildRiskSnapshot` (daily 7:00 AM workflow or an admin) | Admin, or a member of the board's team |
| `MorningBrief` | One day's spoken brief: `date`, text, `audio_url` | `createMorningBrief` (daily 7:05 AM workflow or an admin) | Admin only |
| `BriefingRun` | One Monday briefing send: headline, subject, body, recipients, per-recipient results, outcome | `Monday Briefing` workflow (Mondays 8:00 AM) or an admin | Admin only |
| `WhatsAppMessage` | Masked sender, inbound text, agent reply, status, `message_id`, `received_at` | Kept as an admin-only log; no code writes it now | Admin only |
| `AiCache` | A stored AI or audio answer with `key`, `kind`, `model`, `expires_at` (24 hours); no prompt or credential | Server code after an AI call (service role) | Admin only |
| `WeatherReading` | Last single Open-Meteo reading from the original weather path | `getWeather` (unused by pages now) | Admin and user |
| `PlanUpload` | One uploaded plan file reference and kind, so extraction can prove the file belongs to the caller | The uploading member or admin | Creator and admins |
| `ProposedItem` | One row confirmed from an imported plan (name, due date, hours, owner role, dependency); never written to Monday.com | The importing member or admin | Creator and admins |
| `AvatarSession` | One video conversation: provider conversation id and timings; no key or transcript | `createAvatarSession`, `endAvatarSession` | Creator and admins |
| `VoiceSession` | One voice assistant call: owner and timings, so nobody can end someone else's call | Voice server functions | Creator and admins |
| `User` | Platform user with role `admin` or `user`, and `teams` | Base44 (App Users); only an admin can change `teams` | Platform rules. The app has no user page: people, roles and teams are managed in the Base44 dashboard (App Users); the admin-checked `listUsers` function remains for admin tooling |

Access rules differ by entity. `WorkItem`, `Board` and `RiskSnapshot` are readable by admins and by members whose `User.teams` contains the record's team. `SyncRun`, `IntegrationHealth`, `DeploymentEvent` and `WeatherReading` are readable by admin and user. `WhatsAppMessage`, `MorningBrief`, `BriefingRun` and `AiCache` are admin only. `AvatarSession`, `VoiceSession`, `PlanUpload` and `ProposedItem` are readable by their creator and admins. Create, update and delete are admin only, except that a member can create `PlanUpload` and `ProposedItem` rows and edit or delete their own. Only an admin can change `User.teams`. `githubWebhook` writes with the service-role client, which is why its own gate matters.

## Error handling

| Failure | Where detected | Behavior |
| --- | --- | --- |
| Not signed in | `_authed` `beforeLoad`; `requireUser` | Redirect to `/login` with `returnTo` for pages; 401 for server functions and routes |
| Auth lookup outage (429, 503) | `authQuery` | Not treated as signed out; error boundary with Try again, nothing cached |
| Non-admin runs a sync | `runMondaySync`; `/api/sync-monday` | Server function returns `blocked` with category `permission`; the route returns 403; the button is disabled in the UI |
| Monday 401 | `mondayGraphql` | Category `auth`. SyncRun `failed`, nothing written to `WorkItem`. No retry |
| Monday 403 | `mondayGraphql` | Category `permission`, same handling |
| Monday 429, or GraphQL rate or complexity error | `mondayGraphql` | Category `rate_limit`. Recorded and reported, never retried in a loop |
| Monday timeout (12 s) | `AbortSignal.timeout` | Category `timeout` |
| Unparseable or error response | `response.json`, `errors` array | Category `malformed_response` |
| Monday unreachable | `fetch` throws | Category `network` |
| `MONDAY_API_TOKEN` missing | start of `syncMondayBoards` | SyncRun `blocked` with `not_configured`; data untouched; Operations card shows blocked |
| Latest sync failed, was blocked or partial, or is older than 45 minutes | `SyncAlert` on Today and Operations | A red notice for a failed run (with the number of failures in a row) or an amber one for blocked, partial or overdue; nothing is shown while the newest run succeeded recently. Rule in `src/lib/syncHealth.js` |
| Empty read | after pagination | SyncRun `partial` with an explanatory summary; local records left as they were |
| Open-Meteo 429, timeout or bad payload | `outsideContext` forecast read | Falls back to the National Weather Service and reports the Open-Meteo failure in `source_failures`; if both fail, or Nager.Date fails, returns `ok: false` with `rate_limit`, `timeout` or `malformed_response`; isolated from the rest of the page |
| Agent 429 | `InvokeLLM` catch | Explicit rate-limited answer text, status `error`, category `rate_limit` |
| Agent unparseable or unavailable | `InvokeLLM` catch | Category `malformed_response` or `unavailable`; explicit text, never an invented answer |
| No items visible | `runWorkAgent` | Status `no_data` with a message to ask an admin to sync |
| GitHub webhook: wrong method, unset secret, wrong or missing secret, bad body | `githubWebhook` | 405, 503, 401, 400 respectively; nothing stored on any of them |
| Unlinked WhatsApp chat | Agent channel | Not answered: anonymous access is off, so only a chat linked to a registered app user is served |
| Server error (5xx) | error-capture middleware | Recorded as an alert for the app owner with secret values scrubbed; 4xx responses are not recorded |
| CI notify without secret or on non-2xx | notify job | Skips with a log line when the secret is unset; retries up to 3 times with the same delivery id, then fails the job if the response is still non-2xx |
| Access report on a plan without the API | access-report job | 403 or 404 reported as not available on this plan; collaborators still listed |

## Secrets inventory

Names and locations only; no value appears in this document or in the repository.

| Secret | Lives in | Used by |
| --- | --- | --- |
| `MONDAY_API_TOKEN` | Base44 app secret | Server-only Monday client; authenticates GraphQL calls |
| `GITHUB_WEBHOOK_SECRET` | Base44 app secret | `githubWebhook` keys an HMAC-SHA256 of the raw request body with it and compares the result with `X-Hub-Signature-256` in constant time; unset = 503, mismatch = 401 |
| `BASE44_WEBHOOK_SECRET` | GitHub repository secret | Sent by the notify job; must equal `GITHUB_WEBHOOK_SECRET` |
| `ACCESS_REPORT_TOKEN` | GitHub repository secret (optional) | Token with Administration read for the access report; falls back to the workflow token |
| `TAVUS_API_KEY` | Base44 app secret | `createAvatarSession`, `endAvatarSession` and `listAvatarOptions`; read server-side only |
| Auth0 client credentials | Base44 Settings, Authentication, SSO | Held by the platform for the OIDC code exchange; never in code or entities |

No credential is needed for Open-Meteo, and the AI gateway is authenticated by the platform and billed to the app's AI credits. The deploy webhook URL is written in `ci.yml`, not stored as a secret. The Operations page shows only whether each secret exists, never its value.

## Connecting WhatsApp

The native Base44 channel is the whole setup: nothing to register, nothing to configure in Meta.

1. **Open Agents.** In Dashboard > Agents, select `work_intelligence_assistant`.
2. **Open its WhatsApp tab.** Base44 manages the number, so there is no Meta app, token or webhook to create.
3. **Press Send to Chat**, or use Chat on WhatsApp on the Ask the agent page. WhatsApp opens with the activation code already filled in.
4. **Send that first message unedited.** The activation code links the chat to the signed-in account, and every later answer is read with that account's rules.
5. **Read transcripts in the Users tab** of Dashboard > Agents, beside the channel summary.
6. **Credit use.** Each message costs 1 integration credit.

