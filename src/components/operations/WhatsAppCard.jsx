import { Check, Minus } from "lucide-react";
import { whatsappChannel } from "@/content/projectNotebook";
import WhatsAppConsole from "./WhatsAppConsole";
import WhatsAppMessages from "./WhatsAppMessages";

// The public backend-function URL. The editor preview's dev server does not serve /functions/*,
// so the console posts to this absolute address; the published app serves it on its own host.
export const WHATSAPP_WEBHOOK_URL = whatsappChannel.webhookUrl;

const FLAGS = [
  ["verify_token", "Verification token"],
  ["app_secret", "App secret"],
  ["access_token", "Access token"],
  ["phone_number_id", "Phone number ID"],
];

export default function WhatsAppCard({ state, isAdmin, messages = [], onRefresh }) {
  const flags = state?.whatsapp;
  const connected = Boolean(flags && FLAGS.every(([key]) => flags[key]));

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">WhatsApp channel</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Base44's native agent channel is the way in: Base44 manages the number, and the first message from Chat on
            WhatsApp links that chat to the signed-in account. This card is the optional Meta Cloud API path in front of
            the same read-only agent; it stores every inbound text with its reply and never stores the full sender
            number.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm font-medium ${
            connected
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {connected ? "Connected" : "Configured, untested"}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {FLAGS.map(([key, label]) => (
          <span key={key} className="inline-flex items-center gap-1">
            {flags?.[key] ? (
              <Check className="h-3.5 w-3.5 text-emerald-700" />
            ) : (
              <Minus className="h-3 w-3 text-muted-foreground" />
            )}
            {label} {flags?.[key] ? "set" : "missing"}
          </span>
        ))}
      </div>

      <div className="mt-3 rounded-md border border-border bg-secondary/40 p-2">
        <p className="text-sm text-muted-foreground">Webhook URL</p>
        <p className="mt-0.5 break-all font-mono text-sm">{WHATSAPP_WEBHOOK_URL}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          GET answers Meta's verification handshake and POST takes messages. A reply is stored even when the outbound
          credentials are missing, with the status shown on the row.
        </p>
        {flags && !flags.app_secret ? (
          <p className="mt-1 text-sm text-amber-900">
            Signature check inactive: while WHATSAPP_APP_SECRET is unset the route accepts unsigned calls.
          </p>
        ) : null}
      </div>

      <WhatsAppMessages messages={messages} />
      {isAdmin ? <WhatsAppConsole latest={messages[0]} onTested={onRefresh} /> : null}
    </section>
  );
}