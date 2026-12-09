import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import CommandPalette from "@/components/search/CommandPalette";
import ItemPanel from "@/components/items/ItemPanel";
import { Keycap } from "@/components/search/Highlight";

/** Top-bar search: a button, the ⌘K / Ctrl K shortcut, and the item panel a work-item result opens. */
export default function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [item, setItem] = useState(null);
  const [isMac, setIsMac] = useState(true);

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent));
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search pages, runbook and work items"
        className="flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
      >
        <Search className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Search</span>
        <span className="hidden items-center gap-1 sm:flex">
          <Keycap>{isMac ? "⌘" : "Ctrl"}</Keycap>
          <Keycap>K</Keycap>
        </span>
      </button>

      <CommandPalette open={open} onOpenChange={setOpen} onPickItem={setItem} />
      <ItemPanel item={item} onClose={() => setItem(null)} />
    </>
  );
}