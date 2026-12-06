import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { SearchX } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import ErrorState from "@/components/states/ErrorState";
import SkeletonList from "@/components/states/SkeletonList";
import FiltersBar from "@/components/items/FiltersBar";
import WorkItemTable from "@/components/items/WorkItemTable";
import ItemPanel from "@/components/items/ItemPanel";
import SourceBadge from "@/components/SourceBadge";
import { useSourceMode } from "@/lib/useSourceMode";

const DEFAULT_SORT = "-item_updated_at";

export const Route = createFileRoute("/_authed/items")({
  validateSearch: (search) => ({
    q: typeof search.q === "string" ? search.q : undefined,
    board: typeof search.board === "string" ? search.board : undefined,
    status: typeof search.status === "string" ? search.status : undefined,
    owner: typeof search.owner === "string" ? search.owner : undefined,
    sort: typeof search.sort === "string" ? search.sort : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Work items · Monday Work Intelligence" },
      { name: "description", content: "Search, filter and inspect Monday-sourced work items." },
    ],
  }),
  component: WorkItemsPage,
});

function WorkItemsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { boards, mode, isLoading: boardsLoading } = useSourceMode();
  const [openItem, setOpenItem] = useState(null);

  const filters = {
    search: search.q || "",
    board: search.board || "all",
    status: search.status || "all",
    owner: search.owner || "all",
    sort: search.sort || DEFAULT_SORT,
  };

  // Filters live in the URL, so a filtered view can be shared or reloaded.
  const setFilters = (updater) => {
    const next = typeof updater === "function" ? updater(filters) : updater;
    navigate({
      to: "/items",
      replace: true,
      search: {
        q: next.search.trim() || undefined,
        board: next.board !== "all" ? next.board : undefined,
        status: next.status !== "all" ? next.status : undefined,
        owner: next.owner !== "all" ? next.owner : undefined,
        sort: next.sort !== DEFAULT_SORT ? next.sort : undefined,
      },
    });
  };

  const query = {};
  if (filters.board !== "all") query.board_name = filters.board;
  if (filters.status !== "all") query.status = filters.status;
  if (filters.owner !== "all") query.owner = filters.owner;
  if (filters.search.trim()) query.title = { $regex: filters.search.trim(), $options: "i" };

  const { data: items = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["work-items", filters],
    queryFn: async () => {
      const page = await base44.entities.WorkItem.filter(query, { limit: 200, sort: filters.sort });
      return page?.items ?? [];
    },
  });

  const { data: owners = [] } = useQuery({
    queryKey: ["work-items", "owners"],
    queryFn: async () => {
      const result = await base44.entities.WorkItem.list({ distinct: "owner" });
      return (result?.items ?? []).filter(Boolean).sort();
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Work items"
        subtitle="Search, filter and sort every work item you can read; the query runs on the server, so access rules apply first."
        actions={<SourceBadge mode={mode} loading={boardsLoading} />}
      />

      <FiltersBar filters={filters} setFilters={setFilters} boards={boards} owners={owners} resultCount={items.length} />

      <div className="rounded-lg border border-border bg-card">
        {isError ? (
          <div className="p-4">
            <ErrorState
              title="Could not load work items"
              message={error?.message || "The data request failed."}
              onRetry={() => refetch()}
            />
          </div>
        ) : isLoading ? (
          <SkeletonList rows={6} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No items match these filters"
            message="Clear a filter, or check that the board you expect is actually synced."
            action={
              <button
                type="button"
                onClick={() => setFilters({ search: "", board: "all", status: "all", owner: "all", sort: DEFAULT_SORT })}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-secondary"
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <WorkItemTable items={items} onOpen={setOpenItem} />
        )}
      </div>

      <ItemPanel item={openItem} onClose={() => setOpenItem(null)} />
    </div>
  );
}