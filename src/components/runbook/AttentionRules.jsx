import DataTable from "@/components/notebook/DataTable";
import { attentionRules } from "@/content/appGuide";

export default function AttentionRules() {
  return (
    <div className="space-y-3">
      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{attentionRules.intro}</p>
      <DataTable
        columns={[
          { key: "reason", label: "Reason" },
          { key: "when", label: "Applies when" },
          { key: "score", label: "Score" },
        ]}
        rows={attentionRules.rows}
        dense
      />
      <div className="rounded-lg border border-border bg-card p-3">
        <h3 className="text-sm font-semibold">Computed once, used everywhere</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {attentionRules.shared.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}