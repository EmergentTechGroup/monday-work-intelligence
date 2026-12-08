import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import ErrorState from "@/components/states/ErrorState";
import { useAuth } from "@/lib/AuthContext";

export const Route = createFileRoute("/_authed/users")({
  head: () => ({
    meta: [
      { title: "Users · Monday Work Intelligence" },
      { name: "description", content: "App users, their role and the teams whose work they can read." },
    ],
  }),
  component: UsersPage,
});

const TEAM_LABELS = { facilities: "Facilities", "it-security": "IT & Security", unassigned: "Unassigned" };
const teamLabel = (team) => TEAM_LABELS[team] || team;

function TeamsCell({ teams }) {
  if (!Array.isArray(teams) || teams.length === 0) {
    return <span className="text-sm text-muted-foreground">No teams</span>;
  }
  return (
    <span className="flex flex-wrap gap-1.5">
      {teams.map((team) => (
        <span
          key={team}
          className="rounded-full border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-foreground"
        >
          {teamLabel(team)}
        </span>
      ))}
    </span>
  );
}

function UsersPage() {
  const { user, isLoadingAuth } = useAuth();
  const isAdmin = user?.role === "admin";

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["app-users"],
    // The platform's User entity is not readable from a member or SSO session, so the list comes from
    // the listUsers function, which checks the admin role and returns only what this page shows.
    queryFn: async () => {
      try {
        const response = await base44.functions.invoke("listUsers", {});
        const payload = response?.data ?? response;
        if (!payload?.ok) throw new Error(payload?.error || "The request failed.");
        return Array.isArray(payload.users) ? payload.users : [];
      } catch (err) {
        const status = err?.status ?? err?.response?.status;
        if (status === 403) throw Object.assign(new Error("Only an admin can see the user list."), { status });
        throw new Error(err?.response?.data?.error || err?.data?.error || err?.message || "The request failed.");
      }
    },
    enabled: isAdmin,
    retry: false,
  });

  if (isLoadingAuth) {
    return (
      <div className="space-y-6">
        <PageHeader title="Users" subtitle="Who can sign in, and which teams' work each person can read." />
        <div className="space-y-2" aria-hidden="true">
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-14 animate-pulse rounded-lg border border-border bg-card" />
          ))}
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader title="Users" subtitle="Who can sign in, and which teams' work each person can read." />
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
            Only an admin can see the user list.
          </p>
        </div>
      </div>
    );
  }

  const rows = [...(data ?? [])].sort((a, b) => String(a.email || "").localeCompare(String(b.email || "")));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        subtitle="Who can sign in, and which teams' work each person can read. Teams are set by an admin; a member reads only the boards, items and risk snapshots whose team is on their list."
      />

      {isError && error?.status === 403 ? (
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
            Only an admin can see the user list.
          </p>
        </div>
      ) : isError ? (
        <ErrorState
          title="Could not read the user list"
          message={error?.message || "The request failed."}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="space-y-2" aria-hidden="true">
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-14 animate-pulse rounded-lg border border-border bg-card" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={Users} title="No users yet" message="Invite people from the app's App Users page." />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="sticky top-0 bg-secondary text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Person</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Teams</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{row.full_name || "No name"}</p>
                    <p className="text-muted-foreground">{row.email}</p>
                  </td>
                  <td className="px-4 py-3 capitalize text-foreground">{row.role || "user"}</td>
                  <td className="px-4 py-3">
                    {row.role === "admin" ? (
                      <span className="text-sm text-muted-foreground">Every team</span>
                    ) : (
                      <TeamsCell teams={row.teams} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}