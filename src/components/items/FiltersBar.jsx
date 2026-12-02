import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const STATUSES = ["Not started", "In progress", "Blocked", "Stuck", "Done"];
const SORTS = [
  { value: "-item_updated_at", label: "Last updated (newest)" },
  { value: "item_updated_at", label: "Last updated (oldest)" },
  { value: "due_date", label: "Due date" },
  { value: "title", label: "Title (A–Z)" },
];

export default function FiltersBar({ filters, setFilters, boards, owners, resultCount }) {
  const update = (key, value) => setFilters((prev) => ({ ...prev, [key]: value }));
  const dirty =
    filters.search || filters.board !== "all" || filters.status !== "all" || filters.owner !== "all";

  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filters.search}
            onChange={(e) => update("search", e.target.value)}
            placeholder="Search item titles…"
            className="pl-8"
            aria-label="Search work items by title"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-auto">
          <Select value={filters.board} onValueChange={(v) => update("board", v)}>
            <SelectTrigger aria-label="Filter by board"><SelectValue placeholder="Board" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All boards</SelectItem>
              {boards.map((b) => (
                <SelectItem key={b.id} value={b.name}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.status} onValueChange={(v) => update("status", v)}>
            <SelectTrigger aria-label="Filter by status"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.owner} onValueChange={(v) => update("owner", v)}>
            <SelectTrigger aria-label="Filter by owner"><SelectValue placeholder="Owner" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All owners</SelectItem>
              {owners.map((o) => (
                <SelectItem key={o} value={o}>{o}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.sort} onValueChange={(v) => update("sort", v)}>
            <SelectTrigger aria-label="Sort work items"><SelectValue placeholder="Sort" /></SelectTrigger>
            <SelectContent>
              {SORTS.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between text-sm text-muted-foreground">
        <span>{resultCount} item{resultCount === 1 ? "" : "s"} match</span>
        {dirty ? (
          <button
            onClick={() => setFilters({ search: "", board: "all", status: "all", owner: "all", sort: "-item_updated_at" })}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-secondary hover:text-foreground"
          >
            <X className="h-3 w-3" /> Clear filters
          </button>
        ) : null}
      </div>
    </div>
  );
}