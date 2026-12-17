// The pre-sales console tour: the four dashboard screens that make governance visible,
// the tasks that have no agent equivalent, and the closing line that ties them together.
// Written screen by screen so anyone can deliver it, not only the person who built the app.
export const consoleTourIntro =
  "Most of this app's operation happens outside the console: through the app itself, its server functions and its MCP server. The console earns its place at handoff, because it is the one surface where access, credentials and automation are visible together, and the one place a customer inherits control of the app. Four screens, about five minutes.";

export const consoleTourStops = [
  {
    id: "overview",
    screen: "Overview",
    where: "Dashboard → Overview",
    say: "This is where the app is owned: who can open it, who has been invited, and what needs attention today.",
    shows:
      "App visibility set to Private, the invite controls, and the attention cards for Security, Production Agent and Workflows.",
    preEmpts: "Who can get into this, and how would we know if it broke?",
  },
  {
    id: "security",
    screen: "Security",
    where: "Dashboard → Security",
    say: "The app is scanned for exposed credentials, unprotected records and vulnerable dependencies. A finding arrives with evidence, impact and an attack scenario, so it can be judged rather than guessed at.",
    shows:
      "Severity, the date of the last scan, and the controls to acknowledge or resolve. A scan that predates a change is labelled out of date instead of being presented as clean.",
    preEmpts: "How do we know this is safe, and are we looking at a current result?",
  },
  {
    id: "secrets",
    screen: "Secrets",
    where: "Dashboard → Secrets",
    say: "Every credential the app uses lives here and is read only by server code. Nothing in the browser can reach it, and no key is stored in the repository.",
    shows: "The credential names, Add Secret, and Import .env.",
    preEmpts: "Where are the keys, and could someone read them from the page?",
  },
  {
    id: "users",
    screen: "App Users",
    where: "Dashboard → App Users",
    say: "Access is invite-only. Each person is an admin or a member, and the record rules decide what they can read, so a member of one team cannot see another team's work even with a direct link.",
    shows:
      "Invited people and their roles, pending requests and the share controls. The record rules themselves are enforced in the data layer; the Roles & access section of this runbook is the evidence for that.",
    preEmpts: "Can one team see another team's work?",
  },
];

export const consoleOnlyRows = [
  {
    task: "Publish a version",
    why: "Nothing on the public address changes until a person publishes.",
  },
  {
    task: "Connect a custom domain",
    why: "DNS and TLS are set against the app's own domain record.",
  },
  {
    task: "Authorise payments",
    why: "The payment connection is approved by the account owner.",
  },
  {
    task: "Review a security scan",
    why: "Findings need a person to read the evidence and decide.",
  },
  {
    task: "Invite users and set roles",
    why: "Access is granted deliberately, never derived from a request.",
  },
  {
    task: "Billing and credits",
    why: "Usage belongs to the workspace, not to the app.",
  },
  {
    task: "Configure MCP",
    why: "Which entities and routes an outside agent may reach is a choice, not a default.",
  },
];

export const consoleTourNote =
  "Close with the division of labour: everything else the console can do - editing records, reading a workflow's status, re-running a sync, reading scan output - is also reachable through the app's own API and its MCP server. That is the difference between a console that replaces the app and one that governs it, and it is the honest answer to whether maintaining this means living in a browser.";