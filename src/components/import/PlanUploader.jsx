import { useRef, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";

const ACCEPT = ".pdf,.csv,image/png,image/jpeg,image/webp";

/** Drop zone and file picker for one plan file. */
export default function PlanUploader({ onFile, busy, fileName }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const file = event.dataTransfer?.files?.[0];
        if (file) onFile(file);
      }}
      className={`rounded-lg border-2 border-dashed p-6 text-center ${
        dragging ? "border-primary bg-accent" : "border-border bg-card"
      }`}
    >
      <FileUp className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
      <p className="mt-2 text-sm font-medium text-foreground">{fileName || "Drop a plan file here"}</p>
      <p className="mt-0.5 text-sm text-muted-foreground">PDF, image or CSV, up to 10 MB.</p>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-secondary disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {busy ? "Reading the file…" : "Choose a file"}
      </button>
    </div>
  );
}