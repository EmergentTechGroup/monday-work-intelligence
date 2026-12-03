import { createFileRoute } from "@tanstack/react-router";
import PageHeader from "@/components/PageHeader";
import AgentChat from "@/components/agent/AgentChat";
import WhatsAppConnectButton from "@/components/agent/WhatsAppConnectButton";
import SourceBadge from "@/components/SourceBadge";
import { useSourceMode } from "@/lib/useSourceMode";

export const Route = createFileRoute("/_authed/agent")({
  validateSearch: (search) => ({
    q: typeof search.q === "string" ? search.q : undefined,
  }),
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
  const { q } = Route.useSearch();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Ask the work agent"
        subtitle="Read-only answers grounded in the work items you can read; it cannot change a board or an item."
        actions={
          <>
            <SourceBadge mode={mode} />
            <WhatsAppConnectButton />
          </>
        }
      />
      <AgentChat initialQuestion={q} />
    </div>
  );
}