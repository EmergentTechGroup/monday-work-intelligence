import { Activity, BookOpen, LayoutDashboard, ListChecks, Sparkles, Sun, Upload } from "lucide-react";

/**
 * The sidebar, in order. One list so the sidebar and global search can never disagree.
 * `description` is the one line search matches on and the palette shows under the name.
 */
export const NAV = [
  {
    to: "/",
    label: "Overview",
    icon: LayoutDashboard,
    description: "Work items, status breakdown and sync state at a glance.",
  },
  {
    to: "/today",
    label: "Today",
    icon: Sun,
    description: "What needs attention today, the briefing, risk radar and the external week.",
  },
  {
    to: "/items",
    label: "Work items",
    icon: ListChecks,
    description: "Search, filter and inspect Monday-sourced work items.",
  },
  {
    to: "/agent",
    label: "Ask the agent",
    icon: Sparkles,
    description: "Ask plain-language questions and read cited answers.",
  },
  {
    to: "/operations",
    label: "Integrations & operations",
    icon: Activity,
    description: "Service readiness, sync history and recent deployments.",
  },
  {
    to: "/import-plan",
    label: "Import a plan",
    icon: Upload,
    description: "Read a plan from a PDF, image or CSV into reviewable rows.",
  },
  {
    to: "/architecture",
    label: "Architecture & runbook",
    icon: BookOpen,
    description: "How it is built, how access is enforced, and what has been tested.",
  },
];