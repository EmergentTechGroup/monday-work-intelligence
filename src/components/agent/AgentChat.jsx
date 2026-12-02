import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, RotateCcw, Send, Sparkles, TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { askWorkAgent } from "@/lib/server-fns";
import { fmtDateTime } from "@/lib/format";

const SUGGESTIONS = [
  "What's slipping this week and who should I nudge?",
  "Weekly briefing",
  "What is blocked or stuck right now, and who owns it?",
];

export default function AgentChat({ initialQuestion = "" }) {
  const ask = useServerFn(askWorkAgent);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState(initialQuestion);
  const [pending, setPending] = useState(false);
  const endRef = useRef(null);

  const send = async (text) => {
    const question = (text ?? draft).trim();
    if (!question || pending) return;
    setDraft("");
    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setPending(true);
    try {
      const result = await ask({ data: { question } });
      setMessages((prev) => [...prev, { role: "agent", result }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "agent",
          result: {
            status: "error",
            answer: `The agent could not be reached (${err?.message || "request failed"}). No answer was generated.`,
            citations: [],
          },
        },
      ]);
    } finally {
      setPending(false);
      requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: "end" }));
    }
  };

  return (
    <div className="flex h-[calc(100vh-13rem)] min-h-[520px] flex-col rounded-lg border border-border bg-card">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-xl py-6 text-center">
            <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <Sparkles className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-medium">Ask about the work items you can read</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The agent is read-only. It answers from records your account is allowed to see, and says so when the data
              does not cover the question.
            </p>
          </div>
        ) : (
          messages.map((message, index) =>
            message.role === "user" ? (
              <div key={index} className="flex justify-end">
                <p className="max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground">
                  {message.text}
                </p>
              </div>
            ) : (
              <AgentAnswer
                key={index}
                result={message.result}
                onRetry={() => send(messages[index - 1]?.text || "")}
              />
            ),
          )
        )}
        {pending ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Reading permitted records…
          </div>
        ) : null}
        <div ref={endRef} />
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border px-3 pt-3">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => send(s)}
            disabled={pending}
            className="rounded-full border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex items-center gap-2 p-3"
      >
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask about status, owners, due dates or boards…"
          aria-label="Question for the work agent"
          maxLength={500}
        />
        <Button type="submit" disabled={pending || !draft.trim()} size="icon" aria-label="Send question">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}

function AgentAnswer({ result, onRetry }) {
  const failed = result.status === "error" || result.status === "no_data";
  return (
    <div className="max-w-[95%] space-y-2">
      <div
        className={`rounded-lg border px-3 py-2 text-sm ${
          failed ? "border-amber-200 bg-amber-50 text-amber-900" : "border-border bg-muted/40"
        }`}
      >
        <p className="flex items-start gap-2 whitespace-pre-line">
          {failed ? <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> : null}
          <span>{result.answer}</span>
        </p>
        {failed && onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-card px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-100"
          >
            <RotateCcw className="h-4 w-4" /> Retry
          </button>
        ) : null}
        {result.insufficient_data ? (
          <p className="mt-2 text-sm font-medium">Marked as insufficient data: the visible records do not answer this.</p>
        ) : null}
        {result.basis ? <p className="mt-2 text-sm text-muted-foreground">Basis: {result.basis}</p> : null}
      </div>

      {result.citations?.length ? (
        <div className="space-y-1 pl-1">
          <p className="text-sm text-muted-foreground">Cited records</p>
          <ul className="flex flex-wrap gap-1.5">
            {result.citations.map((c) => (
              <li key={c.id} className="rounded-full border border-border bg-card px-2 py-0.5 text-sm">
                {c.title} <span className="text-muted-foreground">· {c.board}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="pl-1 text-sm text-muted-foreground">
        {typeof result.records_considered === "number" ? `Records considered: ${result.records_considered} · ` : ""}
        data last refreshed {result.data_last_refreshed ? fmtDateTime(result.data_last_refreshed) : "unknown"}
      </p>
    </div>
  );
}