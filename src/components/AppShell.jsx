import { useState } from "react";
import { Link, Outlet } from "@tanstack/react-router";
import { Activity, BookOpen, LayoutDashboard, ListChecks, Menu, Sparkles, X } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useSourceMode } from "@/lib/useSourceMode";
import { cn } from "@/lib/utils";
import SourceBadge from "@/components/SourceBadge";

const NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/items", label: "Work items", icon: ListChecks },
  { to: "/agent", label: "Ask the agent", icon: Sparkles },
  { to: "/operations", label: "Integrations & operations", icon: Activity },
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
          activeProps={{ className: "bg-secondary text-foreground font-medium" }}
          inactiveProps={{ className: "text-muted-foreground hover:bg-secondary/60 hover:text-foreground" }}
          className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors"
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{label}</span>
        </Link>
      ))}
    </nav>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const { mode, mixed } = useSourceMode();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-muted/30">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card px-3 py-4 lg:flex">
        <Link to="/" className="mb-6 flex items-center gap-2 px-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
            MW
          </span>
          <span className="text-sm font-semibold leading-tight">
            Monday Work
            <br />
            Intelligence
          </span>
        </Link>
        <NavList />
        <div className="mt-auto rounded-md border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">Interview demo build</p>
          <p className="mt-1">Every connection state here reflects what is actually configured.</p>
        </div>
      </aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 bg-card p-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-semibold">Monday Work Intelligence</span>
              <button onClick={() => setOpen(false)} aria-label="Close navigation" className="rounded p-1 hover:bg-secondary">
                <X className="h-4 w-4" />
              </button>
            </div>
            <NavList onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-background/90 px-4 py-3 backdrop-blur sm:px-6">
          <button onClick={() => setOpen(true)} aria-label="Open navigation" className="rounded p-1 hover:bg-secondary lg:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <SourceBadge mode={mode} detail={mixed ? "mixed sources" : undefined} className="hidden sm:inline-flex" />
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium leading-tight">{user?.full_name || "Signed-in user"}</p>
              <p className="text-[11px] capitalize text-muted-foreground">{user?.role || "member"}</p>
            </div>
            <button
              onClick={() => logout()}
              className={cn("rounded-md border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-secondary")}
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}