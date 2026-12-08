import { createClientFromRequest } from "npm:@base44/sdk";

/**
 * The people who can sign in, for the Users page: name, email, role and the teams each member may read.
 *
 * Why a function: the platform's User entity is not readable with a member or SSO session token, so the
 * page cannot list it directly. This function checks the caller first, from the caller's own token:
 * anonymous callers get 401 and anyone whose role is not admin gets 403. Only then does it read the
 * list with the service role, and it returns just the four fields the page shows. Nothing is written,
 * nothing else on the user record (status flags, verification, app ids) leaves the function.
 *
 * The user list takes no paging options (the platform refuses them for this entity), so it is read whole.
 *
 * Input: none (GET or POST). Output: { ok: true, users: [{ id, full_name, email, role, teams }] },
 * otherwise { ok: false, error } with the HTTP status.
 */
export default async function (req: Request): Promise<Response> {
  const base44 = createClientFromRequest(req);

  let caller: any;
  try {
    caller = await base44.auth.me();
  } catch {
    return Response.json({ ok: false, error: "Sign in to see the user list." }, { status: 401 });
  }
  if (caller?.role !== "admin") {
    return Response.json({ ok: false, error: "Only an admin can see the user list." }, { status: 403 });
  }

  let rows: any;
  try {
    rows = await base44.asServiceRole.entities.User.list();
  } catch (error: any) {
    console.error("listUsers read failed", error?.status, error?.message);
    return Response.json({ ok: false, error: "Could not read the user list." }, { status: 502 });
  }

  const list = Array.isArray(rows) ? rows : rows?.items ?? [];
  const users = list.map((row: any) => ({
    id: row.id,
    full_name: row.full_name ?? null,
    email: row.email ?? null,
    role: row.role === "admin" ? "admin" : "user",
    teams: Array.isArray(row.teams) ? row.teams.filter((team: unknown) => typeof team === "string") : [],
  }));

  return Response.json({ ok: true, users });
}
