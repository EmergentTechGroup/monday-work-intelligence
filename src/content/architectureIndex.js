import {
  apiCalls,
  apiCallsNote,
  appSummary,
  attentionRules,
  diagramTracks,
  freshData,
  howToVerify,
  knownLimits,
  outsideData,
  pagesIntro,
  scheduleRows,
  searchGuide,
  secretRows,
  secretsNote,
} from "@/content/appGuide";
import * as notebook from "@/content/projectNotebook";
import { NAV } from "@/lib/navigation";

/** Every string inside a value, so a section is searchable without copying its copy. */
const flatten = (value, out = []) => {
  if (value == null) return out;
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((entry) => flatten(entry, out));
  else if (typeof value === "object") Object.values(value).forEach((entry) => flatten(entry, out));
  return out;
};

const text = (...parts) => flatten(parts).join(" · ").replace(/\s+/g, " ").trim();

/**
 * The Architecture & runbook page, section by section, in page order.
 * `id` is the anchor id on the page, so a result can scroll straight to it.
 */
export const ARCHITECTURE_SECTIONS = [
  {
    id: "what",
    title: "What the app does",
    body: text(appSummary),
    subheadings: ["Today shows what needs attention", "An item opens in a panel", "Ask the agent", "Drafts to copy"],
  },
  { id: "purpose", title: "Purpose", body: text(notebook.mission, notebook.buildInfo), subheadings: [] },
  {
    id: "pages",
    title: "Pages, search & schedules",
    body: text(pagesIntro, NAV.map((page) => [page.label, page.description]), searchGuide, scheduleRows),
    subheadings: ["Sidebar order", "Search", "Scheduled workflows"],
  },
  {
    id: "status",
    title: "Status summary",
    body: text(notebook.scope),
    subheadings: ["In scope", "Out of scope", "Assumptions"],
  },
  {
    id: "attention",
    title: "Needs attention rule",
    body: text(attentionRules),
    subheadings: ["Computed once, used everywhere"],
  },
  { id: "capabilities", title: "Capability matrix", body: text(notebook.capabilityMatrix), subheadings: [] },
  { id: "access", title: "Roles & access", body: text(notebook.accessMatrix), subheadings: [] },
  { id: "diagram", title: "System diagram", body: text(diagramTracks), subheadings: diagramTracks.map((t) => t.title) },
  {
    id: "flow",
    title: "Data flow & trust boundary",
    body:
      "Browser to server function with the caller's token, entity access rules applied before rows exist, the narrow service-role client, external calls made server side, and team scope.",
    subheadings: [],
  },
  { id: "api", title: "API calls", body: text(apiCalls, apiCallsNote), subheadings: [] },
  {
    id: "outside",
    title: "Outside data",
    body: text(outsideData),
    subheadings: ["How it is used", "When it fails"],
  },
  { id: "lifecycle", title: "Data lifecycle", body: text(freshData, notebook.dataLifecycle), subheadings: [] },
  { id: "failures", title: "Failure handling", body: text(notebook.failureHandling), subheadings: [] },
  {
    id: "agent",
    title: "Agent design & evaluation set",
    body: text(notebook.agentDesign, notebook.evaluation),
    subheadings: [],
  },
  { id: "whatsapp", title: "WhatsApp channel", body: text(notebook.whatsappChannel), subheadings: ["Base44 native agent channel", "Who is answered, and with which data", "Connecting WhatsApp"] },
  { id: "secrets", title: "Secrets", body: text(secretRows, secretsNote), subheadings: [] },
  { id: "features", title: "Feature checklist", body: text(notebook.features), subheadings: [] },
  { id: "tests", title: "Test report", body: text(notebook.tests), subheadings: [] },
  {
    id: "runbooks",
    title: "Setup runbooks",
    body: text(notebook.runbooks, notebook.ciWorkflowNote),
    subheadings: [
      "Monday.com (read-only sync)",
      "SSO (Auth0 OIDC)",
      "WhatsApp channel",
      "GitHub repository, review and checks",
    ],
  },
  { id: "deploy", title: "Deploy webhook & CI/CD", body: text(notebook.deployWebhook), subheadings: ["Flow", "Secrets"] },
  { id: "verify", title: "How to verify", body: text(howToVerify), subheadings: [] },
  { id: "walkthrough", title: "12-minute walkthrough", body: text(notebook.demoScript), subheadings: [] },
  { id: "manual", title: "Manual actions required", body: text(notebook.manualActions), subheadings: [] },
  { id: "limits", title: "Known limits", body: text(knownLimits), subheadings: [] },
  {
    id: "hardening",
    title: "Limitations & production hardening",
    body: text(notebook.limitations, notebook.risks),
    subheadings: ["Platform", "Missing credentials", "Unfinished in this build", "Before production"],
  },
];

/**
 * Flattens the runbook into searchable results: one per section, plus one per sub-heading
 * that matches, each pointing at its section's anchor.
 */
export function searchArchitecture(query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const results = [];
  for (const section of ARCHITECTURE_SECTIONS) {
    if (section.title.toLowerCase().includes(needle)) {
      results.push({ key: `${section.id}:title`, id: section.id, heading: section.title, parent: null, body: section.body });
      continue;
    }
    const sub = section.subheadings.find((heading) => heading.toLowerCase().includes(needle));
    if (sub) {
      results.push({ key: `${section.id}:sub:${sub}`, id: section.id, heading: sub, parent: section.title, body: section.body });
      continue;
    }
    if (section.body.toLowerCase().includes(needle)) {
      results.push({ key: `${section.id}:body`, id: section.id, heading: section.title, parent: null, body: section.body });
    }
  }
  return results;
}