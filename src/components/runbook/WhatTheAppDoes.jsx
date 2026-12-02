import { appSummary } from "@/content/appGuide";

export default function WhatTheAppDoes() {
  return (
    <div className="space-y-3">
      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{appSummary.briefing}</p>
      <ol className="grid gap-3 md:grid-cols-2">
        {appSummary.flow.map((row, index) => (
          <li key={row.step} className="rounded-lg border border-border bg-card p-3">
            <p className="text-sm font-semibold">
              {index + 1}. {row.step}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{row.detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}