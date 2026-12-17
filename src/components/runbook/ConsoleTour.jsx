import DataTable from "@/components/notebook/DataTable";
import {
  consoleOnlyRows,
  consoleTourIntro,
  consoleTourNote,
  consoleTourStops,
} from "@/content/consoleTour";

export default function ConsoleTour() {
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-muted-foreground">{consoleTourIntro}</p>

      <ol className="grid gap-3 md:grid-cols-2">
        {consoleTourStops.map((stop, index) => (
          <li key={stop.id} className="rounded-lg border border-border bg-card p-4">
            <p className="text-sm font-semibold">
              {index + 1}. {stop.screen}
            </p>
            <p className="mt-0.5 font-mono text-xs text-muted-foreground">{stop.where}</p>
            <dl className="mt-2 space-y-1.5 text-sm text-muted-foreground">
              <div>
                <dt className="font-medium text-foreground">Say</dt>
                <dd>{stop.say}</dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">On screen</dt>
                <dd>{stop.shows}</dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Pre-empts</dt>
                <dd>{stop.preEmpts}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>

      <div>
        <h3 className="mb-2 text-sm font-semibold">What has no agent equivalent</h3>
        <DataTable
          columns={[
            { key: "task", label: "Task" },
            { key: "why", label: "Why it stays in the console" },
          ]}
          rows={consoleOnlyRows}
          dense
        />
      </div>

      <p className="max-w-3xl rounded-lg border border-border bg-secondary p-3 text-sm text-muted-foreground">
        {consoleTourNote}
      </p>
    </div>
  );
}