import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signWhatsAppTestMessage } from "@/lib/server-fns";
import { fmtDateTime } from "@/lib/format";
import { whatsappChannel } from "@/content/projectNotebook";

/**
 * Admin message console: the server signs a real Meta-format payload with WHATSAPP_APP_SECRET,
 * and this posts it to the public webhook function so the inbound path runs end to end.
 */
export default function WhatsAppConsole({ latest, onTested, enabled = true }) {
  const sign = useServerFn(signWhatsAppTestMessage);
  const [question, setQuestion] = useState("Which items are blocked, and who owns them?");
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState(null);

  const onSubmit = async (event) => {
    event.preventDefault();
    setPending(true);
    setOutcome(null);
    try {
      const signed = await sign({ data: { question } });
      if (!signed?.ok) {
        setOutcome({ error: signed?.error || "The payload could not be signed." });
        return;
      }
      const headers = { "Content-Type": "application/json" };
      if (signed.signature) headers["X-Hub-Signature-256"] = signed.signature;
      const response = await fetch(whatsappChannel.webhookUrl, { method: "POST", headers, body: signed.raw });
      const body = await response.json().catch(() => ({}));
      setOutcome({ http: response.status, body, signed: Boolean(signed.signature) });
      await onTested?.();
    } catch (error) {
      setOutcome({ error: error?.message || "The request failed." });
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="mt-3 rounded-lg border border-border bg-secondary/40 p-3">
      <h3 className="text-sm font-semibold text-muted-foreground">Message console (admin)</h3>
      {!enabled ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Disabled: the endpoint is off until WHATSAPP_APP_SECRET is set.
        </p>
      ) : null}
      <form onSubmit={onSubmit} className="mt-2 flex flex-wrap items-center gap-2">
        <Input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          minLength={2}
          maxLength={500}
          required
          disabled={!enabled}
          placeholder="Question to send through the webhook"
          className="h-8 min-w-0 flex-1 text-sm"
        />
        <Button type="submit" size="sm" disabled={!enabled || pending || question.trim().length < 2}>
          {pending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1.5 h-3.5 w-3.5" />}
          Send through webhook
        </Button>
      </form>

      {outcome ? (
        <div className="mt-2 space-y-1 text-sm">
          {outcome.error ? (
            <p className="text-destructive">{outcome.error}</p>
          ) : (
            <p className="text-muted-foreground">
              POST /functions/whatsappWebhook → HTTP {outcome.http} · processed {outcome.body?.processed ?? 0} · signature
              verified against WHATSAPP_APP_SECRET
            </p>
          )}
        </div>
      ) : null}

      {latest ? (
        <div className="mt-2 rounded-md border border-border bg-card p-2">
          <p className="text-sm text-muted-foreground">
            Stored row · {latest.wa_from} · {fmtDateTime(latest.received_at)}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Inbound: {latest.inbound_text}</p>
          <p className="mt-1 text-sm">{latest.agent_reply}</p>
          <p className="mt-1 font-mono text-sm text-muted-foreground">{latest.status}</p>
        </div>
      ) : null}
    </div>
  );
}