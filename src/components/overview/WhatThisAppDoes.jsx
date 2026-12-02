import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { mission } from "@/content/projectNotebook";

const DISMISS_KEY = "monday-work-intelligence:what-this-app-does";

const PILLARS = [
  ["See", "one dashboard across your monday.com boards."],
  ["Ask", "an AI agent that answers from live work data."],
  ["Act", "updates where your team already is, from WhatsApp to GitHub."],
];

/** Short orientation banner at the top of the dashboard. Dismissal is remembered in this browser. */
export default function WhatThisAppDoes() {
  const [dismissed, setDismissed] = useState(false);

  // Read after mount so the server render and the first client render agree.
  useEffect(() => {
    try {
      if (window.localStorage.getItem(DISMISS_KEY) === "1") setDismissed(true);
    } catch {
      // Storage unavailable: the banner simply stays visible.
    }
  }, []);

  if (dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Storage unavailable: dismissed for this view only.
    }
  };

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">What this app does</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{mission}</p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          title="Dismiss"
          className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        {PILLARS.map(([label, text]) => (
          <li key={label} className="rounded-md border border-border bg-secondary/40 px-3 py-2">
            <span className="font-medium">{label}:</span> <span className="text-muted-foreground">{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}