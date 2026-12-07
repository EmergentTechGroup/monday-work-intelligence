import WhatsAppMessages from "./WhatsAppMessages";

/**
 * The native WhatsApp channel. Base44 manages the number and the agent answers on its own
 * channel, so there is no webhook, secret or test console here: the card states how access is
 * bound to a signed-in account, and an admin can read the stored inbound messages.
 */
export default function WhatsAppCard({ isAdmin, messages = [] }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">WhatsApp channel</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Base44's native agent channel is the only way in: Base44 manages the number, and the first message from Chat
            on WhatsApp links that chat to the signed-in account. Only a linked app user is answered, and the answer is
            read with that account's rules, so a member sees only their teams' work.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-sm font-medium text-emerald-800">
          Base44-managed number
        </span>
      </div>

      {isAdmin ? (
        <WhatsAppMessages messages={messages} />
      ) : (
        <p className="mt-3 rounded-md bg-secondary px-3 py-2 text-sm text-muted-foreground">
          Stored messages and their replies are admin-only.
        </p>
      )}
    </section>
  );
}