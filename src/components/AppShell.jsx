import { useState } from "react";
import { Link, Outlet } from "@tanstack/react-router";
import { Activity, BookOpen, LayoutDashboard, ListChecks, Menu, Sparkles, Sun, Upload, Users, X } from "lucide-react";
import { useSourceMode } from "@/lib/useSourceMode";
import SourceBadge from "@/components/SourceBadge";
import UserMenu from "@/components/UserMenu";

const NAV = [
  { to: "/today", label: "Today", icon: Sun },
  { to: "/items", label: "Work items", icon: ListChecks },
  { to: "/import-plan", label: "Import a plan", icon: Upload },
  { to: "/agent", label: "Ask the agent", icon: Sparkles },
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/operations", label: "Integrations & operations", icon: Activity },
  { to: "/users", label: "Users", icon: Users },
  { to: "/architecture", label: "Architecture & runbook", icon: BookOpen },
];

function NavList({ onNavigate }) {
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          onClick={onNavigate}
          activeOptions={{ exact: to === "/" }}
          activeProps={{ className: "bg-accent text-accent-foreground font-semibold" }}
          inactiveProps={{ className: "text-muted-foreground hover:bg-secondary hover:text-foreground" }}
          className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors"
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{label}</span>
        </Link>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link to="/today" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
        MW
      </span>
      <span className="text-sm font-semibold leading-tight text-foreground">
        Monday Work
        <br />
        Intelligence
      </span>
    </Link>
  );
}

export default function AppShell() {
  const { mode, mixed, isLoading: boardsLoading } = useSourceMode();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card px-3 py-6 lg:flex">
        <div className="mb-8 px-2">
          <Brand />
        </div>
        <NavList />
        <div className="mt-auto rounded-md border border-border bg-muted/60 p-3 text-sm leading-relaxed text-muted-foreground">
          Every connection state here reflects what is actually configured.
        </div>
      </aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 border-r border-border bg-card p-4 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <Brand />
              <button onClick={() => setOpen(false)} aria-label="Close navigation" className="rounded p-1 hover:bg-secondary">
                <X className="h-4 w-4" />
              </button>
            </div>
            <NavList onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur sm:px-6">
          <button onClick={() => setOpen(true)} aria-label="Open navigation" className="rounded p-1 hover:bg-secondary lg:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <SourceBadge
            mode={mode}
            loading={boardsLoading}
            detail={mixed ? "mixed sources" : undefined}
            className="hidden sm:inline-flex"
          />
          <div className="ml-auto">
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}