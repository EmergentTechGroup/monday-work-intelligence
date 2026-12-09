import { createFileRoute, redirect } from "@tanstack/react-router";

// The Users page is retired: people and roles are managed in the Base44 dashboard (App Users).
// The address stays so old links and bookmarks land on the overview instead of a not-found page.
export const Route = createFileRoute("/_authed/users")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
