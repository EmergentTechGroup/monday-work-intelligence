import DataTable from "@/components/notebook/DataTable";
import { outsideData } from "@/content/appGuide";

export default function OutsideData() {
  return (
    <div className="space-y-3">
      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{outsideData.intro}</p>
      <DataTable
        columns={[
          { key: "source", label: "Source" },
          { key: "call", label: "Request" },
          { key: "cache", label: "Cache" },
          { key: "used", label: "Where it shows" },
        ]}
        rows={outsideData.sources}
        dense
      />
      <div className="rounded-lg border border-border bg-card p-3">
        <h3 className="text-sm font-semibold">How it is used</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {outsideData.facts.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold">When it fails</h3>
        <DataTable
          columns={[
            { key: "case", label: "Case" },
            { key: "category", label: "Category returned" },
            { key: "behaviour", label: "What the page shows" },
          ]}
          rows={outsideData.failures}
          dense
        />
      </div>
    </div>
  );
}