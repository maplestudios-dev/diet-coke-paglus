import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { lookupDietCoke, type DietCokeSku } from "@/lib/barcodes";

type Props = {
  onDetected: (code: string, sku: DietCokeSku | null) => void;
  onClose: () => void;
};

export const BarcodeScanner = ({ onDetected, onClose }: Props) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const [scanning, setScanning] = useState(true);

  useEffect(() => {
    // @ts-ignore
    const Detector = window.BarcodeDetector;
    if (!Detector) {
      setSupported(false);
      return;
    }
    const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] });
    let cancelled = false;

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes && codes.length > 0) {
              const raw = String(codes[0].rawValue || "").replace(/\D/g, "");
              if (raw) {
                setScanning(false);
                cancelled = true;
                onDetected(raw, lookupDietCoke(raw));
                return;
              }
            }
          } catch {
            // ignore detection errors per frame
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch (e: any) {
        setError(e?.message || "Camera unavailable");
      }
    })();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!supported) {
    return (
      <div className="border-2 border-primary p-6 bg-ink text-background">
        <p className="mono text-[10px] uppercase tracking-[0.3em] text-primary mb-2">Barcode unsupported</p>
        <p className="text-sm text-background/80">
          Your browser doesn't support live barcode scanning. Use the photo upload option instead.
        </p>
        <button
          onClick={onClose}
          className="mt-4 mono text-[10px] uppercase tracking-[0.3em] underline hover:text-primary"
        >
          Close
        </button>
      </div>
    );
  }

  return (
    <div className="relative border-2 border-primary bg-ink overflow-hidden">
      <video ref={videoRef} className="w-full h-72 object-cover" muted playsInline />
      {/* viewfinder */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="w-3/4 h-24 border-2 border-primary/80 relative">
          <div className="absolute left-0 right-0 top-1/2 h-px bg-primary animate-pulse" />
        </div>
      </div>
      <button
        onClick={onClose}
        aria-label="Close scanner"
        className="absolute top-2 right-2 bg-ink/80 text-background border border-background/30 p-1.5 hover:bg-primary transition"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="absolute bottom-2 left-2 mono text-[10px] uppercase tracking-[0.3em] text-background/80 flex items-center gap-2">
        {scanning && <Loader2 className="h-3 w-3 animate-spin text-primary" />}
        {error || (scanning ? "Point at can barcode" : "Found")}
      </div>
    </div>
  );
};