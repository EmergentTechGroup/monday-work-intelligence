import { fmtDateTime } from "@/lib/format";

export default function WhatsAppMessages({ messages = [] }) {
  if (!messages.length) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        No WhatsApp message has been received yet. Rows appear here only after a real delivery or a signed call from the
        message console.
      </p>
    );
  }

  return (
    <ul className="mt-3 divide-y divide-border rounded-lg border border-border">
      {messages.map((message) => (
        <li key={message.id} className="px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">
              {message.wa_from} · <span className="font-normal text-muted-foreground">{message.inbound_text}</span>
            </p>
            <span className="text-sm text-muted-foreground">{fmtDateTime(message.received_at)}</span>
          </div>
          <p className="mt-1 line-clamp-3 text-sm">{message.agent_reply}</p>
          <p className="mt-1 font-mono text-sm text-muted-foreground">{message.status}</p>
        </li>
      ))}
    </ul>
  );
}