import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorState({ title = "Something went wrong", message, onRetry, className = "" }) {
  return (
    <div className={`rounded-lg border border-red-200 bg-red-50 p-4 ${className}`}>
      <p className="flex items-center gap-2 text-sm font-medium text-red-800">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        {title}
      </p>
      {message ? <p className="mt-1 text-sm leading-relaxed text-red-800">{message}</p> : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-card px-3 py-1.5 text-sm font-medium text-red-800 hover:bg-red-100"
        >
          <RotateCcw className="h-4 w-4" /> Retry
        </button>
      ) : null}
    </div>
  );
}