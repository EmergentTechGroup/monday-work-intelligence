import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

const AGENT_NAME = "work_intelligence_assistant";

/** Opens the native WhatsApp channel for the agent. The link carries the activation code. */
export default function WhatsAppConnectButton() {
  const [href, setHref] = useState(null);

  useEffect(() => {
    setHref(base44.agents.getWhatsAppConnectURL(AGENT_NAME));
  }, []);

  if (!href) {
    return (
      <Button variant="outline" size="sm" disabled>
        <MessageCircle className="mr-1.5 h-4 w-4" />
        Chat on WhatsApp
      </Button>
    );
  }

  return (
    <Button asChild variant="outline" size="sm">
      <a href={href} target="_blank" rel="noreferrer">
        <MessageCircle className="mr-1.5 h-4 w-4" />
        Chat on WhatsApp
      </a>
    </Button>
  );
}