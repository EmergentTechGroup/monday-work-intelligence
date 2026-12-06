import { useCallback, useEffect, useState } from "react";
import { Loader2, MessageCircle, RefreshCw } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

const HINT = "Scan, send the prefilled message unedited, then ask a question.";
const FAILED = "Couldn't get a WhatsApp link. Try New code.";

export default function WhatsAppQrCard() {
  const [status, setStatus] = useState("loading");
  const [url, setUrl] = useState(null);

  const load = useCallback(async () => {
    setStatus("loading");
    setUrl(null);
    try {
      const response = await base44.functions.invoke("getWhatsAppLink", {});
      const payload = response?.data ?? response;
      if (payload?.ok && payload.url) {
        setUrl(payload.url);
        setStatus("ready");
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
            <MessageCircle className="h-4 w-4 text-primary" />
            Ask it on WhatsApp
          </h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">{HINT}</p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={status === "loading"}>
          <RefreshCw className="mr-1.5 h-4 w-4" />
          New code
        </Button>
      </div>

      <div className="mt-4 flex flex-col items-center gap-3">
        {status === "loading" ? (
          <div className="flex h-[280px] w-[280px] max-w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-secondary">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Getting your link…</p>
          </div>
        ) : status === "error" ? (
          <div className="flex min-h-[280px] w-[280px] max-w-full items-center justify-center rounded-lg border border-dashed border-border bg-secondary p-4">
            <p className="text-center text-sm text-muted-foreground">{FAILED}</p>
          </div>
        ) : (
          <>
            <div className="rounded-lg border border-border bg-white p-3">
              <QRCodeSVG value={url} size={280} level="M" title="WhatsApp link for the Work Intelligence Assistant" />
            </div>
            <p className="w-full select-all break-all text-center text-sm text-muted-foreground">{url}</p>
          </>
        )}
      </div>
    </section>
  );
}