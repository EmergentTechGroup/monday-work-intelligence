import { ChevronDown, LogOut } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";

/** Top-right account menu: who is signed in, their role, and Sign out. */
export default function UserMenu() {
  const { user, isLoadingAuth, logout } = useAuth();

  if (isLoadingAuth) return <span className="block h-9 w-36 animate-pulse rounded-md bg-muted" />;

  const email = user?.email || "";
  const name = user?.full_name || email || "Signed-in user";
  const isAdmin = user?.role === "admin";
  const initials = (user?.full_name || email || "U").trim().slice(0, 2).toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-md border border-border bg-card px-2 py-1.5 text-sm transition-colors hover:bg-secondary">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
          {initials}
        </span>
        <span className="hidden max-w-[180px] truncate font-medium sm:block">{name}</span>
        <span
          className={cn(
            "rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
            isAdmin
              ? "border-primary/30 bg-accent text-accent-foreground"
              : "border-border bg-secondary text-muted-foreground",
          )}
        >
          {isAdmin ? "Admin" : "Member"}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          <p className="truncate text-sm font-medium text-foreground">{name}</p>
          {email ? <p className="truncate text-xs font-normal text-muted-foreground">{email}</p> : null}
          <p className="mt-1 text-xs font-normal text-muted-foreground">Role: {isAdmin ? "Admin" : "Member"}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => logout()} className="gap-2">
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}