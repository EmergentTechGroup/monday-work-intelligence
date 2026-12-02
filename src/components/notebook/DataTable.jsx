export default function DataTable({ columns, rows, dense = false }) {
  return (
    <div className="max-h-[70vh] overflow-auto rounded-lg border border-border">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="sticky top-0 z-10 bg-secondary">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className="px-3 py-2 text-sm font-medium text-muted-foreground">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t border-border/60 align-top">
              {columns.map((col) => (
                <td key={col.key} className={dense ? "px-3 py-1.5" : "px-3 py-2.5"}>
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}