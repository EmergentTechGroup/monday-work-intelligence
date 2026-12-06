import { useState } from "react";
import { Loader2, PhoneOff, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

const HINT = "A live avatar answers from the same headline and top five items as Today.";
const FAILED = "The video assistant could not start. Try again.";

export default function AvatarCallCard() {
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [call, setCall] = useState(null);

  const start = async () => {
    setStatus("starting");
    setError("");
    try {
      const response = await base44.functions.invoke("createAvatarSession", {});
      const payload = response?.data ?? response;
      if (payload?.ok && payload.conversation_url && payload.conversation_id) {
        setCall({ url: payload.conversation_url, id: payload.conversation_id });
        setStatus("live");
      } else {
        setError(payload?.error || FAILED);
        setStatus("error");
      }
    } catch (failure) {
      setError(failure?.response?.data?.error || failure?.message || FAILED);
      setStatus("error");
    }
  };

  const end = async () => {
    const id = call?.id;
    setCall(null);
    setStatus("idle");
    if (!id) return;
    try {
      await base44.functions.invoke("endAvatarSession", { conversation_id: id });
    } catch {
      /* the call is over on this page either way */
    }
  };

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
            <Video className="h-4 w-4 text-primary" />
            Talk to the Work Intelligence Assistant (video)
          </h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">{HINT}</p>
        </div>
        {call ? (
          <Button size="sm" onClick={end}>
            <PhoneOff className="mr-1.5 h-4 w-4" />
            End call
          </Button>
        ) : (
          <Button size="sm" onClick={start} disabled={status === "starting"}>
            {status === "starting" ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Video className="mr-1.5 h-4 w-4" />
            )}
            Start video call
          </Button>
        )}
      </div>

      {error ? (
        <p className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      ) : null}

      {call ? (
        <iframe
          src={call.url}
          title="Work Intelligence Assistant video call"
          allow="camera; microphone; autoplay; display-capture"
          className="mt-3 h-[420px] w-full rounded-lg border border-border bg-secondary"
        />
      ) : status === "starting" ? (
        <div className="mt-3 flex h-[240px] items-center justify-center rounded-lg border border-dashed border-border bg-secondary">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Starting the video assistant…
          </p>
        </div>
      ) : null}

      <p className="mt-3 text-sm text-muted-foreground">
        One video call per minute, up to five minutes each. The call bills Tavus minutes, not app credits.
      </p>
    </section>
  );
}