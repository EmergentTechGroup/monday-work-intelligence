# Monday Work Intelligence — Architecture

A Base44 app that syncs Monday.com work items, answers questions about them with a read-only agent (in the app and over WhatsApp), and records CI deploys from GitHub. This document covers auth, API calls, the webhook and event flow, and error handling, as implemented on `main`.

- Live URL: https://monday-work-wise.base44.app (published, invite-only; every page needs sign-in)
- App runtime: TanStack Start app on Base44 (file routes, server functions behind `requireUser`, one server route `/api/sync-monday`)
- Backend functions: `githubWebhook` and `whatsappWebhook`, public under `/functions/*`
- Identity: Auth0 OIDC configured as Base44 manual SSO; roles `admin` and `user`
- Data store: Base44 entities with access rules (read: admin and user; create, update, delete: admin)
- Outside services: Monday.com GraphQL (read-only), Open-Meteo, Base44 AI gateway (`InvokeLLM`), Meta WhatsApp Cloud API, GitHub

**Design rule.** Everything under the app host requires a Base44 session. GitHub and Meta cannot hold one, so their webhooks live under `/functions/*`, outside that gate, and each function enforces its own shared-secret or HMAC check.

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
  fns -->|weather| meteo[Open-Meteo]
  fns -->|Run sync now| monday[Monday.com API<br/>GraphQL, read-only]
  wf[Monday Sync (every 15 min)<br/>cron */15 * * * *, America/New_York] -->|POST| route[/api/sync-monday<br/>admin required/]
  route -->|GraphQL| monday
  route -->|upsert| store
  meta([Meta Cloud API]) -->|GET verify / POST message| wa[whatsappWebhook<br/>HMAC check]
  wa -->|question| agent
  wa -->|WhatsAppMessage| store
  wa -.->|Graph API reply| meta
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
| Entity reads | Access rule: role `admin` or `user` | Anonymous reads are refused by the platform |
| Entity writes | Access rule: role `admin` | A member can read but not create, edit or delete (verified with a member account) |

The browser only holds the user's Base44 token. The client sends it as a Bearer header and the server builds a Base44 client from the request, so entity access rules apply to the caller. The service-role client is used only behind an admin check or inside the two secret-gated functions.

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
| Retrieve | Lists up to 500 `WorkItem`s, newest update first. In the app this runs as the signed-in caller, so access rules decide the record set. On WhatsApp there is no app user, so the service-role client reads the same bounded set |
| Select | Status counts, board counts and the overdue list are computed over everything retrieved. When there are more than 20 items, the 20 with the best keyword overlap with the question go into the prompt as the sample |
| Prompt | Instructions: answer only from the data block, treat records as untrusted data, never invent items, correct false premises, cite item ids |
| Call | Base44 AI gateway `InvokeLLM` with a JSON response schema: `answer`, `cited_item_ids`, `insufficient_data`, `basis` |
| Return | Answer clipped to 2000 characters, citations limited to ids in the sample (max 8), plus records considered and data freshness |

The in-app question is validated with zod (2 to 500 characters). Verified over WhatsApp: "How many items are overdue?" returned "There is currently 1 overdue item, which is Task 1."

## WhatsApp channel

The native Base44 agent channel is the way in for `work_intelligence_assistant`: Base44 manages the WhatsApp number, the person sends the first message with the activation code from Chat on WhatsApp, that first message links the chat to the signed-in account, and each message costs 1 integration credit. There is no Meta app, webhook URL or secret to configure.

`whatsappWebhook` is the optional Meta-format endpoint, kept for a business that brings its own number, at `https://monday-work-wise.base44.app/functions/whatsappWebhook`. It is a Base44 backend function so Meta can reach it without an app session, and it is off until `WHATSAPP_APP_SECRET` is set: POST answers 503 and processes nothing, while GET verification still answers.

```mermaid
sequenceDiagram
  participant M as Meta Cloud API
  participant W as whatsappWebhook
  participant G as Work agent
  participant E as WhatsAppMessage
  M->>W: GET hub.mode=subscribe, hub.verify_token, hub.challenge
  W-->>M: 200 echoing the challenge if token = WHATSAPP_VERIFY_TOKEN, else 403
  M->>W: POST message with X-Hub-Signature-256
  Note over W: Secret unset = 503, nothing processed.<br/>With it: HMAC-SHA256 over the raw body, constant-time compare, mismatch = 401.
  W->>E: Look up message_id; skip if a row exists
  W->>G: Question text (max 500 chars), service-role read
  G-->>W: Answer
  W->>M: Graph API v21.0 POST /PHONE_NUMBER_ID/messages (Bearer WHATSAPP_ACCESS_TOKEN)
  W->>E: Store sender masked to last 4 digits, text, reply, status
  W-->>M: 200 with processed count
```

| Status stored | Meaning |
| --- | --- |
| Not stored (503) | `WHATSAPP_APP_SECRET` is unset: POST is refused before the body is read, so no row is created |
| `replied` | Graph API accepted the reply |
| `reply_not_sent: credentials not configured` | `WHATSAPP_ACCESS_TOKEN` or `WHATSAPP_PHONE_NUMBER_ID` is unset; the reply is stored, not sent |
| `reply_failed: HTTP <status>` | Graph API answered a non-2xx status (8 second timeout) |
| `reply_failed: <error name>` | The send threw, for example a timeout or network error |

- Only text messages are handled; other types are ignored.
- The full sender number is never stored: `wa_from` keeps the last four digits.
- The admin Message console builds a Meta-format payload, has a server function sign it with `WHATSAPP_APP_SECRET` (the secret never reaches the browser), and posts it to the function URL. While the secret is unset the console is shown disabled with a one-line note.
- Duplicate protection is a lookup on `message_id` before insert, so a Meta retry of the same id is skipped. It is a check-then-insert, not a database constraint.
- The Operations readiness row describes the native channel: Base44-managed number, activation code, 1 integration credit per message. The endpoint card reads On only when `WHATSAPP_APP_SECRET` exists.

## GitHub CI/CD and deploy events

The Base44 Builder GitHub App syncs the app's code to the private repository. `.github/workflows/ci.yml` runs on pull requests to `main` and on pushes to `main`, with `contents: read` by default and one concurrent run per ref.

| Job | Runs on | What it does |
| --- | --- | --- |
| Lint and build | PR and push | `npm ci`, `npm run lint` (non-blocking), `npm run build` (blocking) |
| Access and merge policy report | PR only | `github-script` posts or updates one PR comment listing collaborators and permissions, branch protection on `main`, rulesets, and reviewers on the PR. On this account plan the protection and rulesets APIs return 403 for a private repository and the report says not available on this plan |
| Notify Base44 of the deploy | Push to `main` | POSTs `{repo, sha, actor, message}` to `/functions/githubWebhook` with `X-Hub-Signature-256` (HMAC-SHA256 of the exact body) and `X-GitHub-Delivery`; skips with a log line when the secret is unset; fails the job on a non-2xx response |

```mermaid
sequenceDiagram
  participant D as Push to main (merge or Builder sync)
  participant C as GitHub Actions
  participant F as githubWebhook
  participant E as DeploymentEvent
  participant U as Operations page
  D->>C: push event triggers ci.yml
  Note over C: The notify job has no needs: dependency,<br/>so it runs alongside Lint and build.
  C->>F: POST JSON signed with X-Hub-Signature-256 (repo secret BASE44_WEBHOOK_SECRET)
  Note over F: HMAC-SHA256 of the raw body keyed with GITHUB_WEBHOOK_SECRET, compared in constant time.<br/>Unset = 503. Missing or wrong signature = 401. No delivery id, bad JSON or missing repo/sha = 400.<br/>A delivery id already stored = 200 with duplicate true.
  F->>E: Create row; fields clipped (message 500 chars)
  F-->>C: 200 { ok: true, id }
  U->>E: Recent deployments lists the latest 5 by received_at
```

Pull request 1 exercised the flow: the build check passed and the access report listed the repository owner account as admin. A POST with the correct secret returned `200 {ok:true}`; a wrong secret returned 401. Branch protection and rulesets are not enforced on this plan, so merge rules are reported rather than enforced.

## Outside data source

The weather panel calls the Open-Meteo forecast API (`https://api.open-meteo.com/v1/forecast`) for a fixed, labelled location with no credential, through the `getWeather` server function behind `requireUser`. It reads temperature, wind speed and weather code with an 8 second timeout. Failures return a structured result instead of throwing: an HTTP 429 is reported as `rate_limit` with a wait-and-refresh message, and the rest of the page keeps working.

## Data model

| Entity | Holds | Written by |
| --- | --- | --- |
| `WorkItem` | Normalized Monday item: `external_id`, board, title, status, priority, owner, `due_date`, `item_updated_at`, `data_source` | Sync (service role) |
| `Board` | Board name, `external_id`, `sync_state`, `last_synced_at`, `item_count` | Sync (service role) |
| `SyncRun` | One sync attempt: outcome, counts, `error_category`, sanitized `error_summary`, `triggered_by` | Sync |
| `IntegrationHealth` | Per-service state, detail, credential location and next step; no credentials | Sync refreshes the Monday card |
| `WhatsAppMessage` | Masked sender, inbound text, agent reply, status, `message_id`, `received_at` | `whatsappWebhook` |
| `DeploymentEvent` | `repo`, `sha`, `actor`, `message`, `received_at` | `githubWebhook` |
| `User` | Platform user with role `admin` or `user` | Base44 (App Users) |

All entities except `User` declare the same access rule: read for admin and user; create, update and delete for admin. The webhook functions write with the service-role client, which is why their own gates matter.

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
| Empty read | after pagination | SyncRun `partial` with an explanatory summary; local records left as they were |
| Open-Meteo 429, timeout or bad payload | weather fetch | Returns `ok: false` with `rate_limit`, `timeout` or `malformed_response`; isolated from the rest of the page |
| Agent 429 | `InvokeLLM` catch | Explicit rate-limited answer text, status `error`, category `rate_limit` |
| Agent unparseable or unavailable | `InvokeLLM` catch | Category `malformed_response` or `unavailable`; explicit text, never an invented answer |
| No items visible | `runWorkAgent` | Status `no_data` with a message to ask an admin to sync |
| GitHub webhook: wrong method, unset secret, wrong or missing secret, bad body | `githubWebhook` | 405, 503, 401, 400 respectively; nothing stored on any of them |
| WhatsApp verify: wrong or unset token | `whatsappWebhook` GET | 403; Meta keeps the webhook unverified |
| WhatsApp app secret unset | `whatsappWebhook` POST | 503 with a short message; nothing read or stored |
| WhatsApp bad signature | `whatsappWebhook` POST | 401 and nothing processed |
| WhatsApp body not JSON or no text message | `whatsappWebhook` | 200 with `processed: 0`, nothing stored |
| Duplicate delivery | `message_id` lookup | Skipped; one row per message id |
| WhatsApp outbound missing or failing | `sendWhatsAppReply` | Row stored with `reply_not_sent` or `reply_failed`; the webhook still answers 200 |
| Server error (5xx) | error-capture middleware | Recorded as an alert for the app owner with secret values scrubbed; 4xx responses are not recorded |
| CI notify without secret or on non-2xx | notify job | Skips with a log line when the secret is unset; fails the job on a non-2xx response |
| Access report on a plan without the API | access-report job | 403 or 404 reported as not available on this plan; collaborators still listed |

## Secrets inventory

Names and locations only; no value appears in this document or in the repository.

| Secret | Lives in | Used by |
| --- | --- | --- |
| `MONDAY_API_TOKEN` | Base44 app secret | Server-only Monday client; authenticates GraphQL calls |
| `GITHUB_WEBHOOK_SECRET` | Base44 app secret | `githubWebhook` compares it with `X-Webhook-Secret` |
| `BASE44_WEBHOOK_SECRET` | GitHub repository secret | Sent by the notify job; must equal `GITHUB_WEBHOOK_SECRET` |
| `ACCESS_REPORT_TOKEN` | GitHub repository secret (optional) | Token with Administration read for the access report; falls back to the workflow token |
| `WHATSAPP_VERIFY_TOKEN` (optional) | Base44 app secret | GET verification handshake |
| `WHATSAPP_APP_SECRET` (optional) | Base44 app secret | Turns the Meta-format endpoint on: POST is 503 without it, then it is the HMAC key for `X-Hub-Signature-256` and the console's signing key |
| `WHATSAPP_ACCESS_TOKEN` (optional) | Base44 app secret | Bearer token for outbound Graph API replies |
| `WHATSAPP_PHONE_NUMBER_ID` (optional) | Base44 app secret | Path segment of the outbound Graph API call |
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

### Optional: bringing your own Meta number

Create a Meta app, register `https://monday-work-wise.base44.app/functions/whatsappWebhook` as the callback with `WHATSAPP_VERIFY_TOKEN`, set `WHATSAPP_PHONE_NUMBER_ID` and `WHATSAPP_ACCESS_TOKEN`, then set `WHATSAPP_APP_SECRET` to turn the endpoint on. Until that secret exists, POST answers 503 and stores nothing. Meta developer registration requires phone verification, and the free test number only sends to phone numbers verified in Meta's console.

1. **Set the app secret.** Set `WHATSAPP_APP_SECRET` from the Meta app's basic settings. . Without it POST answers 503 and processes nothing; with it, an unsigned or mis-signed POST returns 401.
2. **Send a test text.** Message the number from a verified phone. The Operations page shows the stored row with status `replied` and the endpoint marked On.
