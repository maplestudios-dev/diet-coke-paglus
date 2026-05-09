import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PageShell } from "@/components/app/PageShell";
import { BarcodeScanner } from "@/components/app/BarcodeScanner";
import { Button } from "@/components/ui/button";
import { useDeviceIdentity } from "@/hooks/useDeviceIdentity";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Camera, ScanLine, Upload, CheckCircle2, Loader2, Plus, Minus } from "lucide-react";
import { DEFAULT_KCAL_PER_CAN, type DietCokeSku } from "@/lib/barcodes";

type Mode = "choose" | "barcode" | "photo" | "manual";

const Scan = () => {
  const { userId, loading } = useDeviceIdentity();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("choose");
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const [lastBarcode, setLastBarcode] = useState<{ sku: DietCokeSku; count: number; calories: number } | null>(null);

  // photo state
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [photoStage, setPhotoStage] = useState<"idle" | "uploading" | "scanning" | "done">("idle");
  const [aiResult, setAiResult] = useState<{ count: number; confidence: string; notes?: string } | null>(null);

  useEffect(() => {
    if (!loading && !userId) navigate("/");
  }, [loading, userId, navigate]);

  const logCans = async (
    n: number,
    source: "manual" | "scan" | "barcode" | "ai_count",
    opts?: { image_path?: string; barcode?: string; calories_per_can?: number; nextRoute?: string }
  ) => {
    if (!userId || n < 1) return;
    setBusy(true);
    const calories_per_can = opts?.calories_per_can ?? DEFAULT_KCAL_PER_CAN;
    const calories = n * calories_per_can;
    try {
      const { error } = await supabase.from("cans").insert({
        user_id: userId,
        count: n,
        source,
        image_path: opts?.image_path ?? null,
        barcode: opts?.barcode ?? null,
        calories,
      });
      if (error) throw error;
      toast.success(`Logged ${n} can${n === 1 ? "" : "s"} · ${calories} kcal`);
      navigate(opts?.nextRoute ?? "/leaderboard?tab=month");
    } catch (e: any) {
      toast.error(e?.message || "Could not log");
    } finally {
      setBusy(false);
    }
  };

  const handleBarcode = async (code: string, sku: DietCokeSku | null) => {
    if (!sku) {
      toast.error(`Not a Diet Coke barcode (${code}). Try photo mode instead.`);
      setMode("choose");
      return;
    }
    setLastBarcode({ sku, count: 1, calories: sku.calories });
    await logCans(1, "barcode", { barcode: sku.barcode, calories_per_can: sku.calories });
  };

  const handlePhotoFile = (f: File | null) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast.error("Please pick an image.");
    if (f.size > 8 * 1024 * 1024) return toast.error("Max 8MB.");
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setPhotoStage("idle");
    setAiResult(null);
  };

  const runAiScan = async () => {
    if (!file || !userId) return;
    setPhotoStage("uploading");
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${userId}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("can-scans").upload(path, file, {
        contentType: file.type,
      });
      if (upErr) throw upErr;
      setPhotoStage("scanning");
      const { data, error } = await supabase.functions.invoke("scan-cans", {
        body: { image_path: path },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const c = Number(data?.count ?? 0);
      setAiResult({ count: c, confidence: data?.confidence ?? "low", notes: data?.notes });
      setPhotoStage("done");
      if (c > 0) {
        // AI scan auto-logs server-side via edge function, but if it returned a count
        // we still want the user nudged to the live monthly board.
        toast.success(`AI counted ${c} can${c === 1 ? "" : "s"}. Logged.`);
        setTimeout(() => navigate("/leaderboard?tab=month"), 1200);
      } else {
        toast("No Diet Coke cans detected.");
      }
    } catch (e: any) {
      toast.error(e?.message || "Scan failed");
      setPhotoStage("idle");
    }
  };

  return (
    <PageShell>
      <h1 className="display text-5xl mb-2">LOG A SIP.</h1>
      <p className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60 mb-8">
        Scan a barcode · Upload a photo · Or count manually.
      </p>

      {mode === "choose" && (
        <div className="grid sm:grid-cols-3 gap-4">
          <button
            onClick={() => setMode("barcode")}
            className="border-2 border-ink p-6 flex flex-col items-start gap-3 hover:bg-ink hover:text-background transition group"
          >
            <ScanLine className="h-8 w-8 text-primary" />
            <div className="display text-2xl">Scan barcode</div>
            <div className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60 group-hover:text-background/60">
              Live camera · Diet Coke whitelist
            </div>
          </button>
          <button
            onClick={() => setMode("photo")}
            className="border-2 border-ink p-6 flex flex-col items-start gap-3 hover:bg-ink hover:text-background transition group"
          >
            <Camera className="h-8 w-8 text-primary" />
            <div className="display text-2xl">Photo + AI</div>
            <div className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60 group-hover:text-background/60">
              Snap or upload · AI counts cans
            </div>
          </button>
          <button
            onClick={() => setMode("manual")}
            className="border-2 border-ink p-6 flex flex-col items-start gap-3 hover:bg-ink hover:text-background transition group"
          >
            <Plus className="h-8 w-8 text-primary" />
            <div className="display text-2xl">Manual</div>
            <div className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60 group-hover:text-background/60">
              Tap to log a count
            </div>
          </button>
        </div>
      )}

      {mode === "barcode" && (
        <div className="space-y-4">
          <BarcodeScanner onDetected={handleBarcode} onClose={() => setMode("choose")} />
          <button onClick={() => setMode("choose")} className="mono text-[10px] uppercase tracking-[0.3em] underline">
            ← Back
          </button>
        </div>
      )}

      {mode === "photo" && (
        <div className="space-y-4">
          {!preview ? (
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                onClick={() => fileRef.current?.click()}
                className="flex flex-col items-center gap-3 border-2 border-ink h-40 hover:bg-ink hover:text-background transition"
              >
                <Upload className="h-7 w-7 text-primary" />
                <span className="mono text-[10px] uppercase tracking-[0.3em]">Choose image</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handlePhotoFile(e.target.files?.[0] ?? null)}
              />
            </div>
          ) : (
            <div className="border-2 border-ink relative">
              <img src={preview} alt="" className="w-full max-h-96 object-contain bg-ink/5" />
              {(photoStage === "uploading" || photoStage === "scanning") && (
                <div className="absolute inset-0 bg-ink/85 text-background flex flex-col items-center justify-center gap-3">
                  <Loader2 className="h-7 w-7 text-primary animate-spin" />
                  <span className="mono text-[10px] uppercase tracking-[0.3em]">
                    {photoStage === "uploading" ? "Uploading…" : "AI counting cans…"}
                  </span>
                </div>
              )}
              {photoStage === "done" && aiResult && (
                <div className="absolute bottom-0 inset-x-0 bg-ink text-background p-4 flex items-center gap-3">
                  <CheckCircle2 className="h-6 w-6 text-primary" />
                  <div className="display text-3xl">{aiResult.count}</div>
                  <div className="mono text-[10px] uppercase tracking-[0.3em] text-background/60">
                    cans · {aiResult.confidence}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="flex gap-3">
            <Button
              onClick={() => { setMode("choose"); setPreview(null); setFile(null); }}
              variant="outline"
              className="rounded-none border-2 border-ink bg-transparent uppercase font-bold"
            >
              Back
            </Button>
            {preview && photoStage !== "done" && (
              <Button
                onClick={runAiScan}
                disabled={photoStage === "uploading" || photoStage === "scanning"}
                className="flex-1 rounded-none bg-primary uppercase font-bold tracking-wider hover:translate-x-[2px] hover:translate-y-[2px] transition"
              >
                {photoStage === "idle" ? "Count my cans" : "Working…"}
              </Button>
            )}
          </div>
        </div>
      )}

      {mode === "manual" && (
        <div className="border-2 border-ink p-8 max-w-md">
          <p className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60 mb-4">How many cans?</p>
          <div className="flex items-center gap-4 mb-6">
            <button
              onClick={() => setCount(Math.max(1, count - 1))}
              className="h-12 w-12 border-2 border-ink hover:bg-ink hover:text-background transition flex items-center justify-center"
            >
              <Minus className="h-5 w-5" />
            </button>
            <div className="display text-7xl flex-1 text-center">{count}</div>
            <button
              onClick={() => setCount(Math.min(99, count + 1))}
              className="h-12 w-12 border-2 border-ink hover:bg-ink hover:text-background transition flex items-center justify-center"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => setMode("choose")}
              className="rounded-none border-2 border-ink bg-transparent uppercase font-bold"
            >
              Back
            </Button>
            <Button
              disabled={busy}
              onClick={() => logCans(count, "manual")}
              className="flex-1 rounded-none bg-primary uppercase font-bold tracking-wider hover:translate-x-[2px] hover:translate-y-[2px] transition"
            >
              {busy ? "Logging…" : `Log ${count}`}
            </Button>
          </div>
        </div>
      )}
    </PageShell>
  );
};

export default Scan;