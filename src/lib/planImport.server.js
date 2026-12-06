/**
 * Reading an uploaded plan file into reviewable rows.
 *
 * A PDF or image is read as one plan object with its milestones; a CSV is read as a flat list of
 * rows. Extraction runs with the service-role client because Core extraction is a server-side
 * integration, and the caller has already been checked by the server function.
 */

const MILESTONE = {
  type: "object",
  properties: {
    name: { type: "string", description: "Milestone or task name." },
    due_date: { type: "string", description: "Date as YYYY-MM-DD when it can be read." },
    hours: { type: "number", description: "Estimated hours, when stated." },
    owner_role: { type: "string", description: "Role or team responsible, when stated." },
    depends_on: { type: "string", description: "The milestone this one waits on, when stated." },
  },
  required: ["name"],
};

const DOCUMENT_SCHEMA = {
  type: "object",
  properties: {
    client: { type: "string" },
    start_date: { type: "string", description: "Date as YYYY-MM-DD when it can be read." },
    end_date: { type: "string", description: "Date as YYYY-MM-DD when it can be read." },
    budget_usd: { type: "number" },
    milestones: { type: "array", items: MILESTONE },
  },
  required: ["milestones"],
};

const CSV_SCHEMA = { type: "array", items: MILESTONE };

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const normalizeDate = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (DATE_ONLY.test(text)) return text;
  const parsed = Date.parse(text);
  if (!Number.isFinite(parsed)) return "";
  return new Date(parsed).toISOString().slice(0, 10);
};

const normalizeHours = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.round(number * 100) / 100 : null;
};

const normalizeRow = (row) => ({
  name: String(row?.name ?? "").trim().slice(0, 200),
  due_date: normalizeDate(row?.due_date),
  hours: normalizeHours(row?.hours),
  owner_role: String(row?.owner_role ?? "").trim().slice(0, 120),
  depends_on: String(row?.depends_on ?? "").trim().slice(0, 200),
});

export async function extractPlan({ base44, fileUri, kind }) {
  const result = await base44.asServiceRole.integrations.Core.ExtractDataFromUploadedFile({
    file_url: fileUri,
    json_schema: kind === "csv" ? CSV_SCHEMA : DOCUMENT_SCHEMA,
  });

  if (result?.status !== "success") {
    return {
      ok: false,
      error: String(result?.details || "The file could not be read.").slice(0, 300),
      plan: null,
      rows: [],
    };
  }

  const output = result.output;
  const rawRows = kind === "csv" ? (Array.isArray(output) ? output : []) : Array.isArray(output?.milestones) ? output.milestones : [];
  const rows = rawRows.slice(0, 200).map(normalizeRow).filter((row) => row.name);

  const plan =
    kind === "csv"
      ? null
      : {
          client: String(output?.client ?? "").trim().slice(0, 200),
          start_date: normalizeDate(output?.start_date),
          end_date: normalizeDate(output?.end_date),
          budget_usd: normalizeHours(output?.budget_usd),
        };

  return { ok: true, plan, rows };
}