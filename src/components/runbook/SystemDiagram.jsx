import { ArrowRight } from "lucide-react";
import { diagramTracks } from "@/content/appGuide";

export default function SystemDiagram() {
  return (
    <div className="space-y-2">
      {diagramTracks.map((track) => (
        <div key={track.title} className="rounded-lg border border-border bg-card p-3">
          <p className="text-sm font-semibold">{track.title}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {track.nodes.map((node, index) => (
              <span key={node} className="flex items-center gap-1.5">
                {index > 0 ? <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
                <span className="rounded-md bg-secondary px-2 py-1 text-sm">{node}</span>
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">{track.note}</p>
        </div>
      ))}
    </div>
  );
}