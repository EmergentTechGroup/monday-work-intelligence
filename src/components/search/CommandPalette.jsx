import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ListChecks, Search } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { NAV } from "@/lib/navigation";
import { STATUS_CHIP } from "@/lib/format";
import { searchArchitecture } from "@/content/architectureIndex";
import Highlight, { Keycap, matches, snippetFor } from "@/components/search/Highlight";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const MAX_SECTIONS = 6;
const MAX_ITEMS = 6;

/** The ⌘K palette: pages, runbook sections and the work items the caller may already read. */
export default function CommandPalette({ open, onOpenChange, onPickItem }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const needle = query.trim();

  const { data: workItems = [] } = useQuery({
    queryKey: ["work-items", "global-search"],
    enabled: open,
    staleTime: 60_000,
    queryFn: async () => {
      const page = await base44.entities.WorkItem.list({ limit: 200, sort: "-item_updated_at" });
      return page?.items ?? [];
    },
  });

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const pageResults = useMemo(
    () => (needle ? NAV.filter((page) => matches(`${page.label} ${page.description}`, needle)) : []),
    [needle],
  );
  const sectionResults = useMemo(() => searchArchitecture(query).slice(0, MAX_SECTIONS), [query]);
  const itemResults = useMemo(
    () =>
      needle
        ? workItems
            .filter((item) => matches([item.title, item.owner, item.board_name, item.status].join(" "), needle))
            .slice(0, MAX_ITEMS)
        : [],
    [workItems, needle],
  );

  const close = () => onOpenChange(false);

  const goTo = (to, hash) => {
    close();
    navigate({ to, hash });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl gap-0 overflow-hidden p-0">
        <DialogDescription className="sr-only">
          Search pages, the architecture and runbook page, and your work items.
        </DialogDescription>
        <Command shouldFilter={false} className="rounded-xl">
          <CommandInput
            autoFocus
            placeholder="Search…"
            value={query}
            onValueChange={setQuery}
            aria-label="Search the app"
          />
          <CommandList className="max-h-[60vh]">
            <CommandEmpty>
              {needle ? `Nothing matches “${needle}”.` : "Type a page, a runbook section or a work item."}
            </CommandEmpty>

            {pageResults.length ? (
              <CommandGroup heading="Pages">
                {pageResults.map((page) => {
                  const Icon = page.icon;
                  return (
                    <CommandItem key={page.to} value={`page-${page.to}`} onSelect={() => goTo(page.to)}>
                      <Icon className="text-muted-foreground" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block truncate">
                          <Highlight text={page.label} query={needle} />
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          <Highlight text={page.description} query={needle} />
                        </span>
                      </span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ) : null}

            {sectionResults.length ? (
              <>
                <CommandSeparator />
                <CommandGroup heading="Architecture & runbook">
                  {sectionResults.map((section) => (
                    <CommandItem
                      key={section.key}
                      value={`runbook-${section.key}`}
                      onSelect={() => goTo("/architecture", section.id)}
                    >
                      <BookOpen className="text-muted-foreground" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate">
                          {section.parent ? <span className="text-muted-foreground">{section.parent} · </span> : null}
                          <Highlight text={section.heading} query={needle} />
                        </p>
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          <Highlight text={snippetFor(section.body, needle)} query={needle} />
                        </p>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            ) : null}

            {itemResults.length ? (
              <>
                <CommandSeparator />
                <CommandGroup heading="Work items">
                  {itemResults.map((item) => (
                    <CommandItem
                      key={item.id}
                      value={`item-${item.id}`}
                      onSelect={() => {
                        close();
                        onPickItem(item);
                      }}
                    >
                      <ListChecks className="text-muted-foreground" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate">
                          <Highlight text={item.title} query={needle} />
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.board_name || "No board"}
                          {item.owner ? ` · ${item.owner}` : " · unattended"}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${
                          STATUS_CHIP[item.status] || "border-border bg-muted text-muted-foreground"
                        }`}
                      >
                        {item.status}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            ) : null}
          </CommandList>

          <div className="flex items-center gap-3 border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Keycap>↑</Keycap>
              <Keycap>↓</Keycap> move
            </span>
            <span className="flex items-center gap-1">
              <Keycap>↵</Keycap> open
            </span>
            <span className="flex items-center gap-1">
              <Keycap>esc</Keycap> close
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}