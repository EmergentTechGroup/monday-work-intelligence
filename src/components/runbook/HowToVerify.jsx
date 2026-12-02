import DataTable from "@/components/notebook/DataTable";
import { howToVerify } from "@/content/appGuide";

export default function HowToVerify() {
  return (
    <DataTable
      columns={[
        { key: "requirement", label: "Requirement" },
        { key: "where", label: "Where to see it" },
        { key: "expect", label: "What you should see" },
      ]}
      rows={howToVerify}
      dense
    />
  );
}