import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/PageHeader";
import ErrorState from "@/components/states/ErrorState";
import PlanUploader from "@/components/import/PlanUploader";
import PlanPreviewTable from "@/components/import/PlanPreviewTable";
import PlanTimeline from "@/components/import/PlanTimeline";
import { extractPlanFile, saveProposedItems } from "@/lib/server-fns";
import { fmtDate } from "@/lib/format";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSION = /\.(pdf|csv|png|jpe?g|webp)$/i;

export const Route = createFileRoute("/_authed/import-plan")({
  head: () => ({
    meta: [
      { title: "Import a plan · Monday Work Intelligence" },
      { name: "description", content: "Read a plan document or spreadsheet into work items you review first." },
    ],
  }),
  component: ImportPlanPage,
});

const toRows = (rows) =>
  rows.map((row) => ({
    name: row.name,
    due_date: row.due_date || "",
    hours: row.hours === null || row.hours === undefined ? "" : String(row.hours),
    owner_role: row.owner_role || "",
    depends_on: row.depends_on || "",
  }));

function ImportPlanPage() {
  const extract = useServerFn(extractPlanFile);
  const save = useServerFn(saveProposedItems);

  const [fileName, setFileName] = useState("");
  const [kind, setKind] = useState("document");
  const [plan, setPlan] = useState(null);
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(null);

  const handleFile = async (file) => {
    setError(null);
    setSaved(null);
    if (!ALLOWED_EXTENSION.test(file.name)) {
      setError("Use a PDF, PNG, JPEG, WebP or CSV file.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("That file is larger than 10 MB.");
      return;
    }

    const fileKind = /\.csv$/i.test(file.name) ? "csv" : "document";
    setBusy(true);
    setFileName(file.name);
    setRows([]);
    setPlan(null);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      // Recorded against this person before it is read, so the extraction can prove the file is theirs.
      await base44.entities.PlanUpload.create({ file_uri, file_name: file.name, kind: fileKind });
      const result = await extract({ data: { file_uri, kind: fileKind } });
      if (!result?.ok) {
        setError(result?.error || "The file could not be read.");
        return;
      }
      if (!result.rows?.length) {
        setError("No rows were found in that file. Try a clearer file, or one row per line in the CSV.");
        return;
      }
      setKind(fileKind);
      setPlan(result.plan ?? null);
      setRows(toRows(result.rows));
      toast.success(`${result.rows.length} row${result.rows.length === 1 ? "" : "s"} read from ${file.name}.`);
    } catch (err) {
      setError(err?.message || "The file could not be read.");
    } finally {
      setBusy(false);
    }
  };

  const updateRow = (index, next) => setRows((current) => current.map((row, i) => (i === index ? next : row)));
  const removeRow = (index) => setRows((current) => current.filter((_, i) => i !== index));

  const createItems = async () => {
    const usable = rows.filter((row) => row.name.trim());
    if (!usable.length) {
      setError("Every row needs a name before items can be created.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const result = await save({
        data: {
          plan_file_name: fileName,
          source_kind: kind,
          client: plan?.client || "",
          rows: usable.map((row) => ({
            name: row.name.trim(),
            due_date: row.due_date || "",
            hours: Number.isFinite(Number(row.hours)) && row.hours !== "" ? Number(row.hours) : null,
            owner_role: row.owner_role.trim(),
            depends_on: row.depends_on.trim(),
          })),
        },
      });
      if (result?.ok === false) {
        setError(result.error || "The items could not be created.");
        return;
      }
      setSaved({ count: result.created ?? usable.length, fileName });
      setRows([]);
      setPlan(null);
      toast.success(`${result.created ?? usable.length} item${result.created === 1 ? "" : "s"} created.`);
    } catch (err) {
      setError(err?.message || "The items could not be created.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import a plan"
        subtitle="Upload a plan document or spreadsheet, check the rows, then create the items you want to keep."
      />

      {saved ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {saved.count} item{saved.count === 1 ? "" : "s"} created from {saved.fileName}.
          </p>
          <p className="mt-1 text-sm leading-relaxed text-emerald-800">
            Nothing was written to monday.com. The rows are stored as proposed items for review.
          </p>
          <button
            type="button"
            onClick={() => {
              setSaved(null);
              setFileName("");
            }}
            className="mt-3 inline-flex items-center rounded-md border border-emerald-300 bg-card px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
          >
            Import another plan
          </button>
        </div>
      ) : (
        <>
          <PlanUploader onFile={handleFile} busy={busy} fileName={fileName} />

          {error ? <ErrorState title="That file could not be turned into rows" message={error} /> : null}

          {rows.length ? (
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">Preview</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {rows.length} row{rows.length === 1 ? "" : "s"} from {fileName}
                    {plan?.client ? ` · ${plan.client}` : ""}
                    {plan?.start_date || plan?.end_date
                      ? ` · ${plan.start_date ? fmtDate(plan.start_date) : "no start"} to ${plan.end_date ? fmtDate(plan.end_date) : "no end"}`
                      : ""}
                    {plan?.budget_usd ? ` · budget $${plan.budget_usd.toLocaleString("en-US")}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRows([]);
                      setPlan(null);
                      setFileName("");
                      setError(null);
                    }}
                    disabled={saving}
                    className="rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-secondary disabled:opacity-50"
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    onClick={createItems}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {saving ? "Creating…" : "Create items"}
                  </button>
                </div>
              </div>

              <PlanPreviewTable rows={rows} onChange={updateRow} onRemove={removeRow} />

              <div className="rounded-lg border border-border bg-card p-4">
                <h3 className="text-sm font-semibold text-foreground">Timeline</h3>
                <div className="mt-2">
                  <PlanTimeline rows={rows} plan={plan} />
                </div>
              </div>

              <p className="text-sm text-muted-foreground">
                Nothing is saved until you press Create items, and nothing is written to monday.com.
              </p>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}