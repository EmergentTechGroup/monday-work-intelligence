import { Trash2 } from "lucide-react";

const CELL =
  "w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-sm text-foreground hover:border-border focus:border-primary focus:outline-none";

/** Editable preview of the rows read from the file. Nothing here is saved yet. */
export default function PlanPreviewTable({ rows, onChange, onRemove }) {
  const set = (index, field, value) => onChange(index, { ...rows[index], [field]: value });

  return (
    <div className="max-h-[30rem] overflow-auto rounded-lg border border-border bg-card">
      <table className="w-full min-w-[46rem] border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-card">
          <tr className="border-b border-border text-left text-muted-foreground">
            <th className="px-3 py-2 font-medium">Name</th>
            <th className="px-3 py-2 font-medium">Due date</th>
            <th className="w-24 px-3 py-2 font-medium">Hours</th>
            <th className="px-3 py-2 font-medium">Owner role</th>
            <th className="px-3 py-2 font-medium">Depends on</th>
            <th className="w-12 px-2 py-2">
              <span className="sr-only">Remove row</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b border-border last:border-0">
              <td className="px-2 py-1">
                <input
                  value={row.name}
                  onChange={(event) => set(index, "name", event.target.value)}
                  aria-label={`Name of row ${index + 1}`}
                  className={CELL}
                />
              </td>
              <td className="px-2 py-1">
                <input
                  type="date"
                  value={row.due_date}
                  onChange={(event) => set(index, "due_date", event.target.value)}
                  aria-label={`Due date of row ${index + 1}`}
                  className={CELL}
                />
              </td>
              <td className="px-2 py-1">
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={row.hours}
                  onChange={(event) => set(index, "hours", event.target.value)}
                  aria-label={`Hours for row ${index + 1}`}
                  className={CELL}
                />
              </td>
              <td className="px-2 py-1">
                <input
                  value={row.owner_role}
                  onChange={(event) => set(index, "owner_role", event.target.value)}
                  aria-label={`Owner role for row ${index + 1}`}
                  className={CELL}
                />
              </td>
              <td className="px-2 py-1">
                <input
                  value={row.depends_on}
                  onChange={(event) => set(index, "depends_on", event.target.value)}
                  aria-label={`Dependency for row ${index + 1}`}
                  className={CELL}
                />
              </td>
              <td className="px-2 py-1">
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  aria-label={`Remove row ${index + 1}`}
                  className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}