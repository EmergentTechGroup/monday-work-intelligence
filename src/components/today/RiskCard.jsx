import { Info } from "lucide-react";
import Sparkline from "@/components/today/Sparkline";

const SCORE_EXPLANATION =
  "Each open item counts once, at its highest risk: 3 for overdue, stuck or blocked, 1 for due within 3 days or no owner, times its priority (Critical 1.5, High 1.2, Medium 1, Low 0.8). That total is divided by the most the board could score (open items × 3 × 1.5) and scaled to 0-100. Done items in the last 14 days take up to 10 points off. Bands: under 25 low, 25 to 50 elevated, above 50 high.";

const TONES = {
  low: {
    label: "Low risk",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
    line: "text-emerald-600",
    dot: "bg-emerald-500",
  },
  elevated: {
    label: "Elevated",
    badge: "border-amber-200 bg-amber-50 text-amber-800",
    line: "text-amber-600",
    dot: "bg-amber-500",
  },
  high: {
    label: "High risk",
    badge: "border-red-200 bg-red-50 text-red-700",
    line: "text-red-600",
    dot: "bg-red-500",
  },
};

const toneFor = (score) => {
  if (score < 25) return TONES.low;
  if (score <= 50) return TONES.elevated;
  return TONES.high;
};

/** One board on the portfolio risk radar: score, its three risks, the next action and the 14-day trend. */
export default function RiskCard({ board, score, risks = [], action, summary, trend = [] }) {
  const tone = toneFor(score);

  return (
    <div className="flex flex-col rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground" title={board}>
            {board}
          </p>
          <p className={`mt-0.5 text-sm font-medium ${tone.line}`}>{tone.label}</p>
        </div>
        <span
          className={`inline-flex h-11 min-w-[2.75rem] items-center justify-center rounded-lg border px-2 text-lg font-semibold tabular-nums ${tone.badge}`}
        >
          {score}
        </span>
      </div>

      <p
        className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"
        title={SCORE_EXPLANATION}
        aria-label={`How the score works: ${SCORE_EXPLANATION}`}
      >
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">How the score works</span>
      </p>

      {summary ? <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{summary}</p> : null}

      <ul className="mt-3 space-y-1.5">
        {risks.map((risk, index) => (
          <li key={`${index}-${risk}`} className="flex gap-2 text-sm leading-relaxed text-foreground">
            <span className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} aria-hidden="true" />
            <span className="min-w-0">{risk}</span>
          </li>
        ))}
        {risks.length === 0 ? <li className="text-sm text-muted-foreground">No risks recorded.</li> : null}
      </ul>

      {action ? (
        <div className="mt-3 rounded-md bg-secondary px-3 py-2">
          <p className="text-sm font-medium text-foreground">Recommended action</p>
          <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{action}</p>
        </div>
      ) : null}

      <div className="mt-auto pt-3">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>14-day trend</span>
          <span>
            {trend.length} snapshot{trend.length === 1 ? "" : "s"}
          </span>
        </div>
        <Sparkline values={trend} tone={tone.line} />
      </div>
    </div>
  );
}