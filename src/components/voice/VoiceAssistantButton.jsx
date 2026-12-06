import { useState } from "react";
import { Loader2, Mic, MicOff, PhoneOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import useVoiceCall from "@/hooks/useVoiceCall";

const ROLE_LABEL = { you: "You", assistant: "Assistant" };

const STATUS_LINE = {
  idle: "Ready when you are.",
  connecting: "Connecting…",
  live: "Listening. Speak normally.",
  ended: "The call ended.",
  error: "The call did not start.",
};

export default function VoiceAssistantButton() {
  const [open, setOpen] = useState(false);
  const call = useVoiceCall();
  const inCall = call.status === "live" || call.status === "connecting";

  const openCall = () => {
    setOpen(true);
    void call.start();
  };

  const closeCall = () => {
    if (inCall) void call.hangUp();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? openCall() : closeCall())}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Mic className="mr-1.5 h-4 w-4" />
          Talk to the assistant
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Talk to the assistant</DialogTitle>
          <DialogDescription>Ask me what needs attention this week.</DialogDescription>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">{STATUS_LINE[call.status] || STATUS_LINE.idle}</p>

        {call.error ? (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{call.error}</p>
        ) : null}

        <div className="max-h-56 space-y-2 overflow-auto rounded-md border border-border bg-secondary/40 p-3">
          {call.lines.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {inCall ? "Waiting for the assistant to speak…" : "Captions appear here during the call."}
            </p>
          ) : (
            call.lines.map((line, index) => (
              <p key={index} className="text-sm leading-relaxed">
                <span className="font-medium text-muted-foreground">{ROLE_LABEL[line.role]}: </span>
                {line.text}
              </p>
            ))
          )}
        </div>

        {call.blockedAudio ? (
          <Button variant="outline" size="sm" onClick={call.resumeAudio}>
            Play the assistant
          </Button>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          {inCall ? (
            <>
              <Button variant="outline" size="sm" onClick={call.toggleMute}>
                {call.muted ? <MicOff className="mr-1.5 h-4 w-4" /> : <Mic className="mr-1.5 h-4 w-4" />}
                {call.muted ? "Unmute" : "Mute"}
              </Button>
              <Button size="sm" onClick={() => void call.hangUp()}>
                <PhoneOff className="mr-1.5 h-4 w-4" />
                End call
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => void call.start()}>
              <Mic className="mr-1.5 h-4 w-4" />
              Start again
            </Button>
          )}
          {call.status === "connecting" ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
        </div>

        <p className="text-sm text-muted-foreground">
          Calls use voice minutes and count toward the workspace&apos;s credits.
        </p>
      </DialogContent>
    </Dialog>
  );
}