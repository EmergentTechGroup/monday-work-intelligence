import { cn } from "@/lib/utils";

/** Wraps every case-insensitive occurrence of the query in a mark, so a result shows why it matched. */
export default function Highlight({ text = "", query = "", className }) {
  const needle = query.trim().toLowerCase();
  if (!needle) return <span className={className}>{text}</span>;

  const haystack = String(text);
  const parts = [];
  const lower = haystack.toLowerCase();
  let from = 0;
  let at = lower.indexOf(needle);
  while (at !== -1) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(
      <mark key={`${at}-${needle}`} className="rounded-sm bg-primary/20 px-0.5 text-foreground">
        {text.slice(at, at + needle.length)}
      </mark>,
    );
    from = at + needle.length;
    at = needle ? lower.indexOf(needle, from) : -1;
  }
  if (!from) return <span className={className}>{text}</span>;
  return (
    <span className={className}>
      {text.slice(from)}
    </span>
  );
}

/** A short window of the body text around the first match, so the result stays one line. */
export function snippetFor(text = "", query = "", before = 48, after = 78) {
  const source = String(text || "");
  const needle = query.trim().toLowerCase();
  if (!source) return "";
  const at = needle ? source.toLowerCase().indexOf(needle) : -1;
  if (at === -1) return text.length > 130 ? `${text.slice(0, 130).trim()}…` : text;
  const start = Math.max(0, at - before);
  const end = Math.min(text.length, at + needle.length + after);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}

/** True when the text contains the query, ignoring case and surrounding spaces. */
export const matches = (text, query) => {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return String(text || "").toLowerCase().includes(needle);
};

/** One small key cap, used for the ⌘K hint. */
export function Keycap({ children, className }) {
  return (
    <kbd
      className={cn(
        "rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground",
        className,
      )}
    >
      {children}
    </kbd>
  );
}