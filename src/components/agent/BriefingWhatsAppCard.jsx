import { useState } from "react";
import { AlertCircle, CheckCircle2, Headphones, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";

const NOT_LINKED = "Scan the QR code on this page and send the code first, then press Send to WhatsApp again.";

/** Reads { ok, url, error } from a function call, including the error body of a non-2xx answer. */
async function requestLink() {
  try {
    const response = await base44.functions.invoke("getBriefingWhatsAppLink", {});
    return response?.data ?? response;
  } catch (err) {
    const body = err?.response?.data ?? err?.data;
    if (body && typeof body === "object") return body;
    return { ok: false, status: "request_failed", error: err?.message || "The request failed. Try again." };
  }
}

/**
 * Sends today's morning brief audio to the signed-in admin's linked WhatsApp chat.
 *
 * WhatsApp opens with "Send me today's briefing audio" typed; tapping send there makes the assistant
 * answer in that chat with the audio link. A window is opened inside the click so the browser keeps
 * it, then pointed at WhatsApp once the link is ready; if the browser blocked it, a button is shown.
 */
export default function BriefingWhatsAppCard() {
  const { user } = useAuth();
  const [state, setState] = useState({ phase: "idle" });

  if (user?.role !== "admin") return null;

  const send = async () => {
    const tab = typeof window !== "undefined" ? window.open("", "_blank") : null;
    setState({ phase: "loading" });
    const result = await requestLink();
    if (result?.ok && result.url) {
      let opened = false;
      if (tab && !tab.closed) {
        try {
          tab.location.href = result.url;
          opened = true;
        } catch {
          opened = false;
        }
      }
      setState({ phase: "ready", url: result.url, opened });
      return;
    }
    if (tab && !tab.closed) tab.close();
    setState({
      phase: "error",
      notLinked: result?.status === "not_linked",
      message: result?.status === "not_linked" ? NOT_LINKED : result?.error || "Couldn't get the WhatsApp link.",
    });
  };

  return (
    <section id="briefing-on-whatsapp" className="scroll-mt-20 rounded-lg border border-border bg-card p-4">
      <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
        <Headphones className="h-4 w-4 text-primary" />
        Today's briefing audio on WhatsApp
      </h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>
          <span className="font-medium text-foreground">First</span>, scan the QR code above and send the code, so this
          account is linked to your WhatsApp. You only do this once.
        </li>
        <li>Press Send to WhatsApp. WhatsApp opens with the request typed; tap send.</li>
        <li>The assistant replies in that chat with the audio link for today's brief.</li>
      </ol>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={send} disabled={state.phase === "loading"}>
          {state.phase === "loading" ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          ) : (
            <Send className="mr-1.5 h-4 w-4" />
          )}
          {state.phase === "loading" ? "Getting link…" : "Send to WhatsApp"}
        </Button>
        {state.phase === "ready" ? (
          <Button asChild size="sm" variant="outline">
            <a href={state.url} target="_blank" rel="noreferrer">
              Open WhatsApp
            </a>
          </Button>
        ) : null}
      </div>

      {state.phase === "ready" ? (
        <p role="status" className="mt-2 flex items-start gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {state.opened
            ? "WhatsApp is open with the request typed. Tap send there to get the audio."
            : "Your link is ready. Press Open WhatsApp, then tap send there to get the audio."}
        </p>
      ) : null}

      {state.phase === "error" ? (
        <p role="alert" className="mt-2 flex items-start gap-1.5 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {state.message}
        </p>
      ) : null}
    </section>
  );
}
