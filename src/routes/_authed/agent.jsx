import { createFileRoute } from "@tanstack/react-router";
import AgentChat from "@/components/agent/AgentChat";
import SourceBadge from "@/components/SourceBadge";
import { useSourceMode } from "@/lib/useSourceMode";

export const Route = createFileRoute("/_authed/agent")({
  head: () => ({
    meta: [
      { title: "Ask the work agent · Monday Work Intelligence" },
      { name: "description", content: "Read-only Q&A grounded in the work items your account can read." },
    ],
  }),
  component: AgentPage,
});

function AgentPage() {
  const { mode } = useSourceMode();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Ask the work agent</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Retrieval runs with your credentials, so only records you may read are ever sent to the model. Read-only:
            it cannot change a board or an item.
          </p>
        </div>
        <SourceBadge mode={mode} />
      </div>
      <AgentChat />
    </div>
  );
}