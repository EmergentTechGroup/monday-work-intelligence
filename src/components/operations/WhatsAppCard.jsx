import { whatsappChannel } from "@/content/projectNotebook";
import WhatsAppConsole from "./WhatsAppConsole";
import WhatsAppMessages from "./WhatsAppMessages";

// The public backend-function URL. The editor preview's dev server does not serve /functions/*,
// so the console posts to this absolute address; the published app serves it on its own host.
export const WHATSAPP_WEBHOOK_URL = whatsappChannel.webhookUrl;

/**
 * The optional Meta-format endpoint kept beside the native channel. It is off until
 * WHATSAPP_APP_SECRET is set, and the card says so instead of showing a per-secret checklist.
 */
export default function WhatsAppCard({ state, isAdmin, messages = [], onRefresh }) {
  const appSecretSet = Boolean(state?.whatsapp?.app_secret);

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">WhatsApp channel</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Base44's native agent channel is the way in: Base44 manages the number, and the first message from Chat on
            WhatsApp links that chat to the signed-in account. This card is the optional Meta-format endpoint, kept for a
            business that brings its own number. It stores every inbound text with its reply and never stores the full
            sender number.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm font-medium ${
            appSecretSet
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {appSecretSet ? "On · app secret set" : "Off · app secret unset"}
        </span>
      </div>

      <div className="mt-3 rounded-md border border-border bg-secondary/40 p-2">
        <p className="text-sm text-muted-foreground">Webhook URL</p>
        <p className="mt-0.5 break-all font-mono text-sm">{WHATSAPP_WEBHOOK_URL}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          GET answers Meta's verification handshake. POST processes a message only when WHATSAPP_APP_SECRET is set and
          the signature verifies; while it is unset the endpoint answers 503 and stores nothing.
        </p>
      </div>

      {isAdmin ? (
        <WhatsAppMessages messages={messages} />
      ) : (
        <p className="mt-3 rounded-md bg-secondary px-3 py-2 text-sm text-muted-foreground">
          Stored messages and their replies are admin-only.
        </p>
      )}
      {isAdmin ? <WhatsAppConsole latest={messages[0]} onTested={onRefresh} enabled={appSecretSet} /> : null}
    </section>
  );
}