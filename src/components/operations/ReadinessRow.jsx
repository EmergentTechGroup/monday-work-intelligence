export default function ReadinessRow({ name, sub, badge, fact, next, note }) {
  return (
    <div className="grid gap-2 px-4 py-3 md:grid-cols-[minmax(0,11rem)_auto_minmax(0,1fr)] md:items-start md:gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{name}</p>
        {sub ? <p className="text-sm text-muted-foreground">{sub}</p> : null}
      </div>
      <div>{badge}</div>
      <div className="min-w-0">
        {fact ? <p className="text-sm text-foreground">{fact}</p> : null}
        {next ? <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{next}</p> : null}
        {note ? (
          <p className="mt-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-sm text-amber-900">{note}</p>
        ) : null}
      </div>
    </div>
  );
}