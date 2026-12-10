# Monday Work Intelligence

[![CI](https://github.com/EmergentTechGroup/monday-work-intelligence/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/EmergentTechGroup/monday-work-intelligence/actions/workflows/ci.yml)

Syncs [monday.com](https://monday.com) work items, ranks what needs attention this week, answers questions with a read-only agent (in the app and over WhatsApp), and records CI deploys from GitHub.

Built on [Base44](https://base44.com) with [TanStack Start](https://tanstack.com/start) (React 19, plain JavaScript). Architecture, access rules and error handling: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## What it does

- **Sync**: pulls boards and items from monday.com every 15 minutes (read-only) into Base44 entities.
- **Risk Radar**: a daily snapshot that scores each board and flags what is slipping.
- **Morning brief**: a written and spoken summary of the week, generated every morning, which can also be sent to WhatsApp.
- **Ask the agent**: a read-only assistant that answers from the synced data, in the app and on WhatsApp, with the caller's own access rules applied.
- **Import a plan**: upload a plan and review proposed work items before anything is added.
- **Operations**: sync history, integration health and recent deploys recorded by the CI webhook.
- **Access**: sign-in through Auth0 (OIDC); work data is scoped to the user's team and operational data is admin-only.

## Pages

| Page | Route file |
| --- | --- |
| Overview, Today, Work items, Ask the agent, Import a plan, Integrations & operations, Architecture | `src/routes/_authed/*.jsx` (all require sign-in) |

People and roles are managed in the Base44 dashboard under App Users.

## Repository layout

| Path | Contents |
| --- | --- |
| `src/routes/` | File-based routes, server functions and raw HTTP routes (`src/routes/api/`) |
| `src/components/`, `src/lib/` | UI components and shared client and server code |
| `base44/entities/` | Entity schemas with their row-level access rules |
| `base44/functions/` | Backend functions, including the signed `githubWebhook` |
| `base44/workflows/` | Scheduled jobs (sync, Risk Radar, morning brief, Monday briefing) |
| `docs/ARCHITECTURE.md` | System design, authentication and roles, data model, error handling |
| `.github/workflows/ci.yml` | CI: lint, build, access report on pull requests, signed deploy notification on push to `main` |

## Run locally

```bash
npm ci
base44 login   # one-time per machine
base44 link    # one-time per clone
base44 dev     # local backend + app together
```

Other scripts: `npm run lint`, `npm run build`.

## Build and publish

```bash
npm run build         # -> dist/client (assets) + dist/server (the Worker)
base44 deploy         # or publish from the Base44 builder
```

There is no `index.html`: the HTML document is rendered on the server from `src/routes/__root.jsx`. The build runs through the [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/), so dev and build both execute server code in `workerd`.

## Continuous integration and contribution flow

- Pull requests to `main` run **Lint and build** and post an access and merge policy report as a PR comment.
- Every push to `main` that builds sends a signed deploy event (HMAC-SHA256 in `X-Hub-Signature-256`) to the app's webhook, which stores it as a deployment event.
- `main` is protected by a ruleset: changes land through a pull request with a passing **Lint and build** check, and force pushes and branch deletion are blocked. The Base44 Builder sync is exempt so it can push app changes.
- Secrets (`MONDAY_API_TOKEN`, `GITHUB_WEBHOOK_SECRET`, and so on) live in Base44 or GitHub secrets, never in the repository. See the secrets inventory in the architecture doc.

## How the pieces fit

- **Pages** are files in `src/routes/`. A route's `loader` runs on the server for a document request and in the browser for a client navigation; `Route.useLoaderData()` gives the component the resolved data.
- **Server functions** (in `src/lib/server-fns.js`) are RPCs created with `createServerFn`. `src/start.js` runs every one of them through `authMiddleware`, which sends the visitor's token along, so `context.getBase44()` returns a client acting as that visitor and entity access rules apply. `context.getBase44().asServiceRole` bypasses them, so use it only after authenticating the caller (`.middleware([requireUser])`) and checking they may access the records involved: server functions and server routes are public endpoints anyone can call with any input. See **Server Security** in `AGENTS.md`.
- **Secrets** are read in server code with `import { secrets } from "base44:runtime"` → `secrets.get("NAME")`, inside a handler. Never `process.env`.
- **Server routes** (`src/routes/api/*.js`) are raw HTTP endpoints for URLs something other than the app's own code requests (webhooks, downloads, feeds); the app's pages call server functions.
- **Server-only code** lives in `*.server.js` files (TanStack refuses to bundle them for the browser).
- **Auth** is resolved client-side after hydration (`useAuth()`); the server is anonymous on a document request, so per-user pages use `ssr: false`. See **Adding Authentication** in `AGENTS.md`.
- **AI** runs on the Base44 AI gateway with no API key, billed to the app's AI credits (`src/lib/ai.server.js`).
- **Caching**: the platform caches only what a route opts into via `headers()`. Everything else is served fresh.

## License

Copyright (c) 2026 Emergent Tech Group. All rights reserved. This is proprietary software, not open source: viewing it on GitHub is permitted, but copying, modifying, distributing or using it requires prior written permission. See [`LICENSE`](LICENSE).

This project is independent and is not affiliated with, endorsed by, or sponsored by Base44 or monday.com. Product names are trademarks of their respective owners.
