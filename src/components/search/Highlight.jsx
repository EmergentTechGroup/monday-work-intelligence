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
    if (at > from) parts.push(<span key={`t-${from}`}>{text.slice(from, at)}</span>);
    parts.push(
      <mark key={`${at}-${needle}`} className="rounded-sm bg-primary/20 px-0.5 text-foreground">
        {text.slice(at, at + needle.length)}
      </mark>,
    );
    from = at + needle.length;
    at = lower.indexOf(needle, from);
  }
  if (!from) return <span className={className}>{text}</span>;
  if (from < haystack.length) parts.push(text.slice(from));
  return <span className={className}>{parts}</span>;
}

const LEADING_JUNK = /^[\s.,;:!?·•|/\\)\]}>"'`~*_–—-]+/;

/**
 * A short window of the body text around the first match, so the result stays one line.
 * It starts and ends on a word boundary, never opens with stray punctuation, and shows a
 * "…" on each side that was cut.
 */
export function snippetFor(text = "", query = "", before = 48, after = 78) {
  const source = String(text || "").replace(/\s+/g, " ").trim();
  if (!source) return "";
  const needle = query.trim().toLowerCase();
  const at = needle ? source.toLowerCase().indexOf(needle) : -1;

  let start = 0;
  let end = Math.min(source.length, 130);
  if (at !== -1) {
    start = Math.max(0, at - before);
    end = Math.min(source.length, at + needle.length + after);
  }

  // Start on a word boundary: move forward to the next space if it comes before the match,
  // otherwise back to the start of the word the match sits in.
  if (start > 0 && source[start - 1] !== " ") {
    const space = source.indexOf(" ", start);
    start = space !== -1 && (at === -1 || space < at) ? space + 1 : source.lastIndexOf(" ", start) + 1;
  }
  // Pull the end back to a word boundary, but never inside the match.
  if (end < source.length && !/\s/.test(source[end])) {
    const space = source.lastIndexOf(" ", end);
    const floor = at === -1 ? start : at + needle.length;
    if (space > floor) end = space;
    else {
      const next = source.indexOf(" ", end);
      end = next === -1 ? source.length : next;
    }
  }

  const body = source.slice(start, end).replace(LEADING_JUNK, "").trimEnd().replace(/[\s,;:·•|/\\([{<–—-]+$/, "");
  if (!body) return "";
  return `${start > 0 ? "…" : ""}${body}${end < source.length ? "…" : ""}`;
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