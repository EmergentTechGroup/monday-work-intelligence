import DataTable from "@/components/notebook/DataTable";
import { knownLimits } from "@/content/appGuide";

export default function KnownLimits() {
  return (
    <DataTable
      columns={[
        { key: "limit", label: "Limit" },
        { key: "meaning", label: "What it means" },
        { key: "where", label: "Where you see it" },
      ]}
      rows={knownLimits}
      dense
    />
  );
}