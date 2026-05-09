import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Camera, Upload, X, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useDeviceIdentity } from "@/hooks/useDeviceIdentity";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onLogged?: (count: number) => void;
};

type Stage = "idle" | "ready" | "uploading" | "scanning" | "done" | "error";

export const LogSipModal = ({ open, onOpenChange, onLogged }: Props) => {
  const { userId, loading } = useDeviceIdentity();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [result, setResult] = useState<{ count: number; confidence: string; notes?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reset on close
  useEffect(() => {
    if (!open) {
      setFile(null);
      setPreview(null);
      setStage("idle");
      setResult(null);
      setError(null);
    }
  }, [open]);

  // No auth redirect needed — device identity is automatic.

  const handleFile = (f: File | null) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast.error("Please pick an image.");
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      toast.error("Image too large (max 8MB).");
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setStage("ready");
    setResult(null);
    setError(null);
  };

  const handleScan = async () => {
    if (!file || !userId) return;
    setError(null);
    setStage("uploading");
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${userId}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("can-scans").upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (upErr) throw upErr;

      setStage("scanning");
      const { data, error: fnErr } = await supabase.functions.invoke("scan-cans", {
        body: { image_path: path },
      });
      if (fnErr) throw fnErr;
      if (data?.error) throw new Error(data.error);

      const count = Number(data?.count ?? 0);
      setResult({ count, confidence: data?.confidence ?? "low", notes: data?.notes });
      setStage("done");
      if (count > 0) {
        toast.success(`Logged ${count} can${count === 1 ? "" : "s"}.`);
        onLogged?.(count);
      } else {
        toast("No Diet Coke cans detected.");
      }
    } catch (e: any) {
      const msg = e?.message ?? "Scan failed";
      setError(msg);
      setStage("error");
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-none border-2 border-primary bg-ink text-background max-w-lg">
        <DialogHeader>
          <DialogTitle className="display text-3xl tracking-tight">LOG A SIP.</DialogTitle>
          <DialogDescription className="mono text-[10px] uppercase tracking-[0.3em] text-background/60">
            Snap or upload a photo of your Diet Coke can(s). AI counts them.
          </DialogDescription>
        </DialogHeader>

        {!preview && (
          <div className="grid grid-cols-2 gap-3 mt-2">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-3 border-2 border-background/20 h-36 hover:border-primary hover:bg-background/5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Camera className="h-8 w-8 text-primary" />
              <span className="mono text-[10px] uppercase tracking-[0.3em]">Use camera</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-3 border-2 border-background/20 h-36 hover:border-primary hover:bg-background/5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Upload className="h-8 w-8 text-primary" />
              <span className="mono text-[10px] uppercase tracking-[0.3em]">Upload file</span>
            </button>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            />
          </div>
        )}

        {preview && (
          <div className="space-y-4 mt-2">
            <div className="relative border-2 border-background/15">
              <img src={preview} alt="Selected can" className="w-full h-64 object-cover" />
              {stage === "ready" && (
                <button
                  onClick={() => {
                    setFile(null);
                    setPreview(null);
                    setStage("idle");
                  }}
                  className="absolute top-2 right-2 bg-ink/80 text-background border border-background/30 p-1.5 hover:bg-primary hover:text-primary-foreground transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label="Remove image"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              {(stage === "uploading" || stage === "scanning") && (
                <div className="absolute inset-0 bg-ink/85 flex flex-col items-center justify-center gap-3">
                  <Loader2 className="h-8 w-8 text-primary animate-spin" />
                  <span className="mono text-[10px] uppercase tracking-[0.3em] text-background/80">
                    {stage === "uploading" ? "Uploading…" : "AI counting cans…"}
                  </span>
                </div>
              )}
            </div>

            {stage === "done" && result && (
              <div className="border-2 border-primary p-4">
                <div className="flex items-center gap-3 mb-2">
                  {result.count > 0 ? <CheckCircle2 className="h-5 w-5 text-primary" /> : <Sparkles className="h-5 w-5 text-background/60" />}
                  <div className="display text-4xl">{result.count}</div>
                  <div className="mono text-[10px] uppercase tracking-[0.3em] text-background/60">
                    cans · {result.confidence} confidence
                  </div>
                </div>
                {result.notes && <p className="text-sm text-background/70">{result.notes}</p>}
              </div>
            )}

            {stage === "error" && (
              <div className="border-2 border-primary p-4 mono text-xs text-primary">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              {stage === "done" ? (
                <>
                  <Button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setPreview(null);
                      setStage("idle");
                      setResult(null);
                    }}
                    variant="outline"
                    className="flex-1 rounded-none border-2 border-background/30 bg-transparent text-background uppercase font-bold hover:border-background"
                  >
                    Log another
                  </Button>
                  <Button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="flex-1 rounded-none bg-primary uppercase font-bold shadow-pop-red hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition"
                  >
                    Done
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  onClick={handleScan}
                  disabled={stage === "uploading" || stage === "scanning" || !file}
                  className="flex-1 rounded-none bg-primary uppercase font-bold shadow-pop-red hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition disabled:opacity-50"
                >
                  {stage === "uploading" || stage === "scanning" ? "Working…" : "Count my cans"}
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};