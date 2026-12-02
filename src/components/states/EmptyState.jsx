export default function EmptyState({ icon: Icon, title, message, action, className = "" }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-1.5 px-4 py-10 text-center ${className}`}>
      {Icon ? <Icon className="mb-1 h-6 w-6 text-muted-foreground" /> : null}
      <p className="text-sm font-medium text-foreground">{title}</p>
      {message ? <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{message}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}