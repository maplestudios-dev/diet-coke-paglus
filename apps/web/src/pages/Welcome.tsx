/**
 * Welcome.tsx — Full 3-Step Registration / Onboarding Flow
 *
 * Step 0: Loading (fingerprinting in progress)
 * Step 1: City picker — which metro are you from?
 * Step 2: Handle reveal — your permanent identity
 * Step 3: Oath — "I sip. therefore I rank." → Enter
 * Recover: For returning users on a new device
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, RotateCcw, Loader2, MapPin, Check } from "lucide-react";
import { useDeviceIdentity } from "@/hooks/useDeviceIdentity";
import { FloatingCan } from "@/components/app/FloatingCan";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const CITIES = [
  { id: "Mumbai",    label: "MUMBAI",    sub: "MAX CITY. MAX ENERGY." },
  { id: "Delhi",     label: "DELHI NCR", sub: "CAPITAL RIZZ. CAPITAL SIPS." },
  { id: "Bangalore", label: "BANGALORE", sub: "CODE & CAFFEINE." },
  { id: "Hyderabad", label: "HYDERABAD", sub: "FOR THE SPICE." },
  { id: "Chennai",   label: "CHENNAI",   sub: "HOTTER THAN YOUR EX." },
  { id: "Kolkata",   label: "KOLKATA",   sub: "JOY & JOLTS." },
  { id: "Pune",      label: "PUNE",      sub: "SEVEN SEATS LEFT. HURRY." },
];

type Step = "loading" | "city" | "analyzing" | "handle" | "oath" | "recover";

export default function WelcomePage() {
  const { username, loading, isNew, recoverByHandle, deviceId, markOnboardingComplete, updateHandle, error } = useDeviceIdentity();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>("loading");
  const [city, setCity] = useState<string>("");
  const [handleInput, setHandleInput] = useState("");
  const [customHandle, setCustomHandle] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [savingCity, setSavingCity] = useState(false);

  // Sync custom handle with generated username when it first arrives
  useEffect(() => {
    if (username && !customHandle) {
      setCustomHandle(username);
    }
  }, [username]);

  // Redirect returning users straight to home
  useEffect(() => {
    if (!loading && !isNew) {
      navigate("/", { replace: true });
    }
    if (!loading && isNew) {
      setStep("city");
    }
  }, [loading, isNew, navigate]);

  // Handle auto-advancing from analyzing to handle forge
  useEffect(() => {
    if (step === "analyzing") {
      const t = setTimeout(() => setStep("handle"), 3200);
      return () => clearTimeout(t);
    }
  }, [step]);

  // Animate handle reveal on step change
  useEffect(() => {
    if (step === "handle") {
      setRevealed(false);
      const t = setTimeout(() => setRevealed(true), 400);
      return () => clearTimeout(t);
    }
  }, [step]);

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleInput.trim()) return;
    setRecovering(true);
    const success = await recoverByHandle(handleInput);
    setRecovering(false);
    if (success) {
      toast.success("Handle recovered. Welcome back.");
      markOnboardingComplete();
      navigate("/", { replace: true });
    } else {
      toast.error("Handle not found. Check the spelling.");
    }
  };

  const acceptHandle = async () => {
    setSavingCity(true);

    // 1. Update handle if changed
    if (customHandle !== username) {
      const res = await updateHandle(customHandle);
      if (!res.success) {
        toast.error(res.error || "Failed to update handle.");
        setSavingCity(false);
        return;
      }
    }

    // 2. Save city
    if (city && deviceId) {
      await (supabase as any).rpc("save_device_city", {
        p_device_id: deviceId,
        p_city: city,
      });
    }

    setSavingCity(false);
    setStep("oath");
  };

  // ── Step: Loading ─────────────────────────────────────────────────────────
  if (step === "loading") {
    return (
      <main className="min-h-screen bg-ink flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="display text-background text-5xl tracking-tight">CAN GANG<span className="text-primary">.</span></div>
        
        {error ? (
          <div className="max-w-xs space-y-6 mt-8">
            <div className="border-2 border-primary/40 p-4 bg-primary/5">
              <p className="mono text-[10px] uppercase tracking-[0.2em] text-primary mb-2">Initiation Error</p>
              <p className="mono text-xs text-background/60 leading-relaxed">{error}</p>
            </div>
            <button 
              onClick={() => window.location.reload()}
              className="w-full h-12 bg-primary text-white mono text-xs font-bold uppercase tracking-[0.25em] hover:translate-x-[2px] hover:translate-y-[2px] transition"
            >
              Retry Initiation →
            </button>
            <p className="mono text-[9px] text-background/20 uppercase tracking-widest">
              Check your connection or Supabase config.
            </p>
          </div>
        ) : (
          <>
            <Loader2 className="h-6 w-6 text-primary animate-spin mt-4" />
            <p className="mono text-[11px] uppercase tracking-[0.3em] text-background/30 mt-2">
              reading your device…
            </p>
          </>
        )}
      </main>
    );
  }

  // ── Step: Recover ─────────────────────────────────────────────────────────
  if (step === "recover") {
    return (
      <main className="min-h-screen bg-ink text-background flex flex-col items-center justify-center px-4">
        <StepHeader step={2} total={3} />
        <div className="w-full max-w-sm">
          <p className="mono text-[10px] uppercase tracking-[0.25em] text-primary mb-2">Returning member</p>
          <h2 className="display text-4xl text-background mb-1">Get your<br />handle back.</h2>
          <p className="mono text-xs text-background/40 mb-8 leading-relaxed">
            Switched devices or cleared your cache? Type your old handle exactly.
          </p>
          <form onSubmit={handleRecover} className="space-y-4">
            <input
              id="recover-handle-input"
              type="text"
              value={handleInput}
              onChange={(e) => setHandleInput(e.target.value)}
              placeholder="fizz_cold_wolf_4821"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="w-full h-12 bg-[#111] border border-background/20 px-4 mono text-sm text-background placeholder:text-background/20 focus:outline-none focus:border-primary transition"
            />
            <button
              type="submit"
              id="recover-submit-btn"
              disabled={recovering || !handleInput.trim()}
              className="w-full h-12 bg-primary text-white mono text-xs font-bold uppercase tracking-[0.25em] disabled:opacity-40 hover:translate-x-[2px] hover:translate-y-[2px] transition hover:shadow-none shadow-[3px_3px_0_#000] flex items-center justify-center gap-2"
            >
              {recovering ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Recover handle <ArrowRight className="h-4 w-4" /></>}
            </button>
            <button
              type="button"
              onClick={() => setStep("city")}
              className="w-full text-background/30 mono text-[10px] uppercase tracking-[0.2em] hover:text-background/50 transition"
            >
              ← I'm new here
            </button>
          </form>
        </div>
      </main>
    );
  }

  // ── Step 1: City picker ───────────────────────────────────────────────────
  if (step === "city") {
    return (
      <main className="min-h-screen bg-ink text-background flex flex-col items-center justify-center px-4 py-16">
        <StepHeader step={1} total={3} />
        <div className="w-full max-w-md">
          <p className="mono text-[10px] uppercase tracking-[0.25em] text-primary mb-2">Step 1 of 3</p>
          <h2 className="display text-5xl md:text-6xl text-background mb-2 leading-[0.9]">
            Where do<br />you sip?
          </h2>
          <p className="mono text-xs text-background/40 mb-8">Select your territory. The Syndicate tracks sips by chapter.</p>

          <div className="grid grid-cols-1 gap-2">
            {CITIES.map((c) => (
              <button
                key={c.id}
                id={`city-${c.id.toLowerCase()}`}
                onClick={() => setCity(c.id)}
                className={`flex items-center justify-between h-14 px-5 border transition-all
                  ${city === c.id
                    ? "border-primary bg-primary/10 text-background shadow-[3px_3px_0_hsl(var(--primary))]"
                    : "border-background/15 bg-[#111] text-background/70 hover:border-background/40 hover:text-background"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <MapPin className={`h-3.5 w-3.5 ${city === c.id ? "text-primary" : "text-background/30"}`} />
                  <span className="mono text-sm font-bold uppercase tracking-[0.1em]">{c.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="mono text-[10px] text-background/30">{c.sub}</span>
                  {city === c.id && <Check className="h-4 w-4 text-primary" />}
                </div>
              </button>
            ))}
          </div>

          <div className="mt-4 p-3 border border-dashed border-background/10 bg-white/5">
            <p className="mono text-[10px] text-background/40 leading-relaxed italic">
              Note: You don't choose your handle. The Syndicate assigns you one based on your device signature.
            </p>
          </div>


          <button
            id="city-next-btn"
            disabled={!city}
            onClick={() => setStep("analyzing")}
            className="mt-6 w-full h-14 bg-primary text-white display text-lg uppercase tracking-[0.1em] shadow-[4px_4px_0_#000] hover:translate-x-[2px] hover:translate-y-[2px] transition flex items-center justify-center gap-2"
          >
            Initiate Forge <ArrowRight className="h-5 w-5" />
          </button>

          <button
            onClick={() => setStep("recover")}
            className="mt-4 w-full text-background/25 mono text-[10px] uppercase tracking-[0.2em] hover:text-background/50 transition flex items-center justify-center gap-1"
          >
            <RotateCcw className="h-3 w-3" /> I already have a handle
          </button>
        </div>
      </main>
    );
  }

  // ── Step 1.5: Analyzing ───────────────────────────────────────────────────
  if (step === "analyzing") {
    return (
      <main className="min-h-screen bg-ink text-background flex flex-col items-center justify-center px-4 overflow-hidden">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex justify-between items-end mb-8">
            <div className="display text-4xl">ANALYSIS<br /><span className="text-primary">IN PROGRESS</span></div>
            <Loader2 className="h-6 w-6 text-primary animate-spin" />
          </div>

          <div className="space-y-3 font-mono text-[10px] uppercase tracking-[0.2em] text-background/60">
            <div className="flex items-center gap-2 animate-pulse">
              <span className="text-primary">▶</span> HARVESTING DEVICE DNA...
            </div>
            <AnalysisLog text={`TERRITORY SECURED: ${city.toUpperCase()}`} delay={400} />
            <AnalysisLog text="WEBGL RENDERER SIGNATURE: OK" delay={800} />
            <AnalysisLog text="HARDWARE ENTROPY SAMPLED" delay={1200} />
            <AnalysisLog text="IDENTITY HASH GENERATED" delay={1800} />
            <AnalysisLog text="FORGING PERMANENT RECORD..." delay={2400} />
          </div>

          <div className="h-1 w-full bg-background/5 relative overflow-hidden">
            <div className="absolute top-0 left-0 h-full bg-primary animate-[loading_3s_linear_forwards]" />
          </div>
        </div>
        <style>{`
          @keyframes loading {
            0% { width: 0%; }
            100% { width: 100%; }
          }
        `}</style>
      </main>
    );
  }

  // ── Step 2: Handle forge ──────────────────────────────────────────────────
  if (step === "handle") {
    return (
      <main className="min-h-screen bg-ink text-background flex flex-col items-center justify-center px-4 py-20">
        <StepHeader step={2} total={3} />
        <div className="w-full max-w-md text-center">
          <h2 className="display text-5xl md:text-7xl text-background mb-4 leading-[0.85] tracking-tight">
            IDENTITY<br /><span className="text-primary">FORGED.</span>
          </h2>
          <p className="mono text-[10px] uppercase tracking-[0.3em] text-background/40 mb-12">
            The Syndicate has assigned your mark. Customize or accept.
          </p>

          {/* Premium Handle Editor */}
          <div className="relative group mb-12">
            <div className="absolute -inset-1 bg-primary/20 blur opacity-25 group-hover:opacity-40 transition duration-1000 group-hover:duration-200" />
            <div className="relative bg-[#0d0d0d] border-2 border-primary p-6 md:p-10">
              <div className="eyebrow mb-6 text-white/50">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary mr-2" />
                IDENTITY INITIATION · CAN GANG
              </div>
              <h1 className="display-mega text-white mb-6">
                SILVER<br />SYNDICATE<span className="text-primary">.</span>
              </h1>
              <div className="absolute top-0 left-0 w-full h-1 bg-primary/10" />
              
              <div className="flex justify-between items-start mb-10">
                <div className="text-left">
                  <div className="mono text-[9px] uppercase tracking-[0.4em] text-primary mb-1">Sector</div>
                  <div className="display text-xl">{city.toUpperCase() || "GLOBAL"}</div>
                </div>
                <div className="text-right">
                  <div className="mono text-[9px] uppercase tracking-[0.4em] text-background/30 mb-1">Status</div>
                  <div className="display text-xl text-background/60">FOUNDING</div>
                </div>
              </div>

              <div className="absolute -top-12 -left-12 w-32 h-32 opacity-40">
                <FloatingCan />
              </div>

              <div className="relative py-4">
                <input
                  type="text"
                  spellCheck={false}
                  value={customHandle}
                  onChange={(e) => setCustomHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  placeholder="CHOOSE_MARK"
                  className="w-full bg-transparent border-none text-center display text-primary text-2xl md:text-4xl focus:outline-none selection:bg-primary selection:text-white"
                />
                <div className="mt-4 flex justify-center gap-1">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} className="h-[2px] w-4 bg-primary/20" />
                  ))}
                </div>
              </div>

              <div className="mt-10 flex items-center justify-center gap-3">
                <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                <span className="mono text-[9px] uppercase tracking-[0.4em] text-background/25">
                  Permanent · Device-bound · Immutable
                </span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 w-full">
            <button
              id="handle-next-btn"
              disabled={savingCity || !customHandle}
              onClick={acceptHandle}
              className="group relative w-full h-16 bg-primary text-white overflow-hidden transition-all hover:translate-x-[3px] hover:translate-y-[3px]"
            >
              <div className="absolute inset-0 bg-ink translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
              <span className="relative z-10 display text-xl uppercase tracking-[0.1em] group-hover:text-primary transition-colors">
                I ACCEPT THIS MARK <ArrowRight className="inline ml-2 h-5 w-5" />
              </span>
              <div className="absolute bottom-0 right-0 p-1 mono text-[8px] opacity-20">v1.0.4_identity_forge</div>
            </button>
            
            <button
              onClick={() => setStep("city")}
              className="text-background/20 mono text-[9px] uppercase tracking-[0.3em] hover:text-primary transition-colors py-2"
            >
              ← Re-select Territory
            </button>
          </div>
        </div>
      </main>
    );
  }

  // ── Step 3: Oath ──────────────────────────────────────────────────────────
  if (step === "oath") {
    return (
      <main className="min-h-screen bg-ink text-background flex flex-col items-center justify-center px-4">
        <StepHeader step={3} total={3} />
        <div className="w-full max-md text-center">
          <p className="mono text-[10px] uppercase tracking-[0.25em] text-primary mb-2">Step 3 of 3</p>

          <div className="display text-[clamp(2.5rem,10vw,5rem)] leading-[0.85] text-background mb-8">
            I SIP.<br />
            <span className="text-primary">THEREFORE</span><br />
            I RANK.
          </div>

          <p className="mono text-xs text-background/40 mb-8 leading-relaxed max-w-xs mx-auto">
            you're a founding member. 100 seats. you got one.
            scan your cans. log your sips. hold your rank.
            no excuses. no refunds. only Diet Coke.
          </p>

          <div className="border border-background/10 bg-[#111] px-6 py-4 mb-8 inline-block">
            <p className="mono text-[10px] uppercase tracking-[0.2em] text-background/30 mb-1">you are</p>
            <p className="display text-primary text-xl">{username}</p>
            {city && <p className="mono text-[10px] text-background/25 mt-1 uppercase tracking-[0.15em]">{city}</p>}
          </div>

          <button
            id="oath-enter-btn"
            onClick={() => {
              markOnboardingComplete();
              navigate("/");
            }}
            className="w-full h-14 bg-primary text-white mono text-sm font-bold uppercase tracking-[0.3em] hover:translate-x-[2px] hover:translate-y-[2px] transition hover:shadow-none shadow-[3px_3px_0_#000] flex items-center justify-center gap-3"
          >
            Enter Can Gang <ArrowRight className="h-5 w-5" />
          </button>

          <p className="mt-6 mono text-[10px] uppercase tracking-[0.2em] text-background/20">
            Closed beta · India · 100 founding seats
          </p>
        </div>
      </main>
    );
  }

  return null;
}

// ── Step indicator ─────────────────────────────────────────────────────────────
function StepHeader({ step, total }: { step: number; total: number }) {
  return (
    <div className="fixed top-8 left-0 w-full px-8 flex justify-between items-center pointer-events-none">
      <div className="mono text-[10px] uppercase tracking-[0.4em] text-primary/60">
        Initiation Stage {step}/{total}
      </div>
      <div className="flex gap-1">
        {[1, 2, 3].map((s) => (
          <div key={s} className={`h-1 w-6 ${s <= step ? "bg-primary" : "bg-background/10"}`} />
        ))}
      </div>
    </div>
  );
}

function AnalysisLog({ text, delay }: { text: string; delay: number }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), delay);
    return () => clearTimeout(t);
  }, [delay]);

  if (!show) return <div className="h-4" />;
  return (
    <div className="flex items-center gap-2 animate-in fade-in slide-in-from-left-2 duration-300">
      <span className="text-primary font-bold">[OK]</span> {text}
    </div>
  );
}
