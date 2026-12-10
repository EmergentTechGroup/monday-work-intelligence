import { createFileRoute } from "@tanstack/react-router";
import PageHeader from "@/components/PageHeader";
import AgentChat from "@/components/agent/AgentChat";
import WhatsAppConnectButton from "@/components/agent/WhatsAppConnectButton";
import WhatsAppQrCard from "@/components/agent/WhatsAppQrCard";
import BriefingWhatsAppCard from "@/components/agent/BriefingWhatsAppCard";
import VoiceAssistantButton from "@/components/voice/VoiceAssistantButton";
import AvatarCallCard from "@/components/agent/AvatarCallCard";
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
  const { mode, isLoading: boardsLoading } = useSourceMode();
  const { q } = Route.useSearch();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Ask the work agent"
        subtitle="Read-only answers grounded in the work items you can read; it cannot change a board or an item."
        actions={
          <>
            <SourceBadge mode={mode} loading={boardsLoading} />
            <VoiceAssistantButton />
            <WhatsAppConnectButton />
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_344px] lg:items-start">
        <div className="min-w-0 lg:order-1">
          <AgentChat initialQuestion={q} />
        </div>
        <div className="space-y-4 lg:order-2">
          <WhatsAppQrCard />
          <BriefingWhatsAppCard />
        </div>
      </div>

      <AvatarCallCard />
    </div>
  );
}