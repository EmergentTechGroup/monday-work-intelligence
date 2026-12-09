import DataTable from "@/components/notebook/DataTable";
import { NAV } from "@/lib/navigation";
import { pagesIntro, scheduleRows, searchGuide } from "@/content/appGuide";

export default function PagesAndSchedules() {
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-muted-foreground">{pagesIntro}</p>
      <div>
        <h3 className="text-sm font-semibold">Sidebar order</h3>
        <ol className="mt-2 grid gap-2 md:grid-cols-2">
          {NAV.map((page, index) => (
            <li key={page.to} className="rounded-lg border border-border bg-card p-3">
              <p className="text-sm font-semibold">
                {index + 1}. {page.label}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{page.description}</p>
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h3 className="text-sm font-semibold">Search</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {searchGuide.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold">Scheduled workflows</h3>
        <DataTable
          columns={[
            { key: "workflow", label: "Workflow" },
            { key: "when", label: "When it runs" },
            { key: "does", label: "What it does" },
          ]}
          rows={scheduleRows}
          dense
        />
      </div>
    </div>
  );
}
