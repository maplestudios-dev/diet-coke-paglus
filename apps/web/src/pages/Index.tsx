import { useEffect, useMemo, useRef, useState } from "react";
import { Trophy, Flame, ScanLine, ClipboardPaste, Globe2, MapPin, Crown, ArrowRight, Zap, Calendar, Gift, ShieldCheck, BarChart3, Target, Users, Activity, Menu, Sunrise, Sun, Sunset, Moon, LogIn, LogOut, User as UserIcon, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { MenuDrawer } from "@/components/MenuDrawer";
import { useGsapPlayful } from "@/hooks/useGsapPlayful";
import { useLenis } from "@/hooks/useLenis";
import { resolveMonthlyWinners, MOCK_CONTENDERS, type Disqualification } from "@/lib/eligibility";
import { CheckCircle2, XCircle, Clock, Ban, AlertTriangle } from "lucide-react";
import { Waitlist } from "@/components/Waitlist";
import { supabase } from "@/integrations/supabase/client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useDeviceIdentity } from "@/hooks/useDeviceIdentity";
import { LogSipModal } from "@/components/LogSipModal";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FloatingCan } from "@/components/app/FloatingCan";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// ────────────────────────────────────────────────────────────────────────────
// DATA TYPES
// ────────────────────────────────────────────────────────────────────────────

type Entry = {
  rank: number;
  name: string;
  handle: string;
  city: string;
  country: string;
  flag: string;
  cans: number;
  streak: number;
  trend: "up" | "down" | "flat";
};

const TICKER = [
  "CAN GANG IS LIVE. 100 FOUNDING SEATS. GO.",
  "BANGALORE GIRL HIT A 29-DAY STREAK. RESPECT.",
  "7 SEATS LEFT IN PUNE. SLEEP ON IT AND LOSE IT.",
  "NCR GUY JUMPED FROM #5 TO #3 OVERNIGHT. HOW.",
  "MAY CRATE DROPS IN 14 DAYS. ARE YOU EVEN TRYING.",
  "HYDERABAD RIZZ: SCANNED A 12-PACK AT 2AM FROM ZEPTO.",
  "CHENNAI CHAPTER GOING INSANE. JUNE 12.",
  "100 FOUNDING SLOTS. INDIA ONLY. NO WAITLIST FOR LEGENDS.",
  "YOUR STREAK DIES AT MIDNIGHT. DON'T SAY WE DIDN'T WARN YOU.",
  "CAN GANG IS NOT A PHASE. IT'S A LIFESTYLE.",
];

// ──────────────────────────────────────────────────────────────────────────
// SHARED HOOKS
// ──────────────────────────────────────────────────────────────────────────

/** Animates a number from 0 → target over `duration` ms once `start` is true. */
function useCountUp(target: number, start: boolean, duration = 1200, onDone?: () => void) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!start) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else onDone?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, start, duration]);
  return val;
}


// ────────────────────────────────────────────────────────────────────────────
// COMPONENTS
// ────────────────────────────────────────────────────────────────────────────

// Custom event so any nested component (Hero, LogPanel) can open the modal
// owned by <Index>.
const openLogSip = () => window.dispatchEvent(new CustomEvent("fc:open-log-sip"));

const Nav = ({ onOpenMenu }: { onOpenMenu: () => void }) => {
  const { username, signOut, loading } = useDeviceIdentity();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-50 border-b border-ink/10 bg-background/80 backdrop-blur">
      <div className="container flex h-16 items-center justify-between">
        <a href="#" className="flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {/* Custom can mark — minimal SVG, no third-party dep */}
          <div className="flex h-9 w-7 items-center justify-center bg-primary text-primary-foreground">
            <svg viewBox="0 0 20 32" fill="none" className="h-5 w-3.5" aria-hidden>
              {/* Can body */}
              <rect x="2" y="6" width="16" height="20" rx="1" fill="white" opacity="0.95"/>
              {/* Can top cap */}
              <rect x="3" y="2" width="14" height="5" rx="1" fill="white" opacity="0.6"/>
              {/* Can bottom cap */}
              <rect x="3" y="25" width="14" height="5" rx="1" fill="white" opacity="0.6"/>
              {/* Red stripe */}
              <rect x="2" y="14" width="16" height="5" fill="hsl(0 100% 48%)" opacity="0.85"/>
              {/* Tab */}
              <rect x="8" y="0" width="4" height="3" rx="0.5" fill="white" opacity="0.5"/>
            </svg>
          </div>
          <span className="display text-xl tracking-tight">CAN GANG</span>
        </a>
        <nav className="hidden items-center gap-8 md:flex">
          {(["Leaderboard", "Reward", "Waitlist"] as const).map((l) => (
            <a key={l} href={`#${l.toLowerCase()}`} className="nav-underline text-sm font-semibold uppercase tracking-wide hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              {l}
            </a>
          ))}
          <button onClick={openLogSip} className="nav-underline text-sm font-semibold uppercase tracking-wide hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            Log a Sip
          </button>
        </nav>
        <div className="flex items-center gap-3">
          <Button
            onClick={openLogSip}
            className="cta-brutal bg-primary text-primary-foreground hover:bg-primary shadow-pop rounded-none uppercase font-bold hidden sm:inline-flex"
          >
            <Camera className="mr-2 h-4 w-4" /> Log a sip
          </Button>
          {!loading && username && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  aria-label="Account"
                  className="flex h-10 items-center gap-2 px-3 border-2 border-ink hover:bg-ink hover:text-background transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <UserIcon className="h-4 w-4 shrink-0" />
                  <span className="mono text-[10px] uppercase tracking-[0.15em] hidden md:inline truncate max-w-[120px]">
                    {username}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-none border-2 border-ink bg-background">
                <DropdownMenuItem disabled className="mono text-[10px] uppercase tracking-[0.2em] opacity-60 truncate max-w-[220px]">
                  {username}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/feed")}>
                  <Activity className="mr-2 h-4 w-4" /> Feed
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/leaderboard")}>
                  <Trophy className="mr-2 h-4 w-4" /> Leaderboard
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/scan")}>
                  <ScanLine className="mr-2 h-4 w-4" /> Scan a can
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/settings")}>
                  <UserIcon className="mr-2 h-4 w-4" /> My profile
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={openLogSip}>
                  <Camera className="mr-2 h-4 w-4" /> Log a sip
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => signOut()}>
                  <LogOut className="mr-2 h-4 w-4" /> Reset identity
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <button
            onClick={onOpenMenu}
            aria-label="Open menu"
            className="flex h-10 w-10 items-center justify-center border-2 border-ink hover:bg-ink hover:text-background transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  );
};

const Ticker = () => (
  <div className="rule-red border-b-2 border-primary bg-ink text-background overflow-hidden">
    <div className="ticker flex whitespace-nowrap py-3">
      {[...TICKER, ...TICKER, ...TICKER].map((t, i) => (
        <span key={i} className="mx-6 flex items-center gap-4 mono text-[11px] uppercase tracking-[0.25em]">
          <span className="text-primary">●</span>
          <span className="text-background/90">{t}</span>
        </span>
      ))}
    </div>
  </div>
);

const StatCard = ({ target, label, pad, start }: { target: number; label: string; pad: number; start: boolean }) => {
  const [flash, setFlash] = useState(false);
  const val = useCountUp(target, start, 1200, () => {
    setFlash(true);
    window.setTimeout(() => setFlash(false), 220);
  });
  return (
    <div
      className={`border-2 border-[hsl(var(--primary))] bg-[#0D0D0D] p-4 flex flex-col justify-between aspect-[3/4] ${flash ? "border-flash" : ""}`}
    >
      <div className="display text-background text-5xl md:text-6xl leading-none tabular-nums">
        {val.toString().padStart(pad, "0")}
      </div>
      <div className="mono text-[9px] uppercase tracking-[0.25em] text-background/60 mt-3">
        {label}
      </div>
    </div>
  );
};

const Hero = () => {
  const [claimed, setClaimed] = useState<number | null>(null);
  const [email, setEmail] = useState("");
  const [start, setStart] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);

  const [totalCans, setTotalCans] = useState<number | null>(null);

  useEffect(() => {
    supabase.rpc("waitlist_count").then(({ data, error }) => {
      if (!error && typeof data === "number") setClaimed(data);
    });
    (supabase as any).rpc("total_cans_logged").then(({ data, error }: any) => {
      if (!error && typeof data === "number") setTotalCans(data);
    });
    const ch = supabase.channel("hero-cans")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "cans" }, (payload: any) => {
        setTotalCans((t) => (t ?? 0) + (payload.new?.count ?? 1));
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);


  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { setStart(true); io.disconnect(); } }),
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onNotify = (e: React.FormEvent) => {
    e.preventDefault();
    const target = document.getElementById("waitlist");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      if (email) sessionStorage.setItem("fc_pending_email", email);
    }
  };

  const claimedTarget = claimed ?? 0;

  return (
    <section ref={sectionRef} className="relative bg-[#0D0D0D] text-background">
      <div className="container py-10 md:py-24 grid gap-8 md:gap-12 md:grid-cols-12 px-4 md:px-8">
        {/* Left: wordmark + tagline */}
        <div className="md:col-span-7">
          <div className="eyebrow mb-6 text-background/60">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[hsl(var(--primary))] mr-2 align-middle" />
            CLOSED BETA · INDIA INTEL
          </div>

          <h1 className="display-mega text-background">
            <span className="block">CAN</span>
            <span className="block">GANG<span className="text-[hsl(var(--primary))]">.</span></span>
          </h1>

          <div className="mt-6 handwritten text-[hsl(var(--primary))] text-5xl md:text-6xl -rotate-2 origin-left">
            you sip. we rank.
          </div>

          <p className="mt-10 max-w-[44ch] mono text-sm leading-[1.7] text-[#888]">
            seven metros. one obsession. scan your can, paste your zepto order,
            watch your name climb the board. top sipper of the month gets a full
            crate delivered. no cap, no catch.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={openLogSip}
              className="cta-brutal inline-flex items-center gap-2 bg-[hsl(var(--primary))] text-white px-6 h-12 mono text-xs font-bold uppercase tracking-[0.2em] shadow-pop-red hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              <Camera className="h-4 w-4" /> Log a sip
            </button>
            <a
              href="#leaderboard"
              className="inline-flex items-center gap-2 border-2 border-background/30 text-background px-6 h-12 mono text-xs font-bold uppercase tracking-[0.2em] hover:border-[hsl(var(--primary))] hover:text-[hsl(var(--primary))] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              See the rank
            </a>
          </div>
        </div>

        {/* Right: 3 framed stat cards */}
        <div className="md:col-span-5 relative">
          <div className="grid grid-cols-3 gap-3 relative z-10">
            <StatCard target={100} pad={3} label="Founding seats" start={start} />
            <StatCard target={claimedTarget} pad={2} label="Claimed" start={start && claimed !== null} />
            <StatCard target={totalCans ?? 0} pad={3} label="Cans logged" start={start && totalCans !== null} />
          </div>

          <div className="mt-6 eyebrow text-[#888]">
            GET THE NEXT CRATE WINNER IN YOUR INBOX.
          </div>
          <form onSubmit={onNotify} className="mt-2 flex border border-[#333]">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@somewhere.in"
              className="flex-1 bg-[#1A1A1A] px-4 py-3 mono text-sm text-[#F5F5F5] placeholder:text-[#666] focus:outline-none"
            />
            <button
              type="submit"
              className="cta-brutal bg-[hsl(var(--primary))] text-white px-5 mono text-xs font-bold uppercase tracking-[0.2em]"
            >
              Notify me
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};

const TrendArrow = ({ trend }: { trend: Entry["trend"] }) => {
  const m = { up: "↑", down: "↓", flat: "—" }[trend];
  const c = { up: "text-primary", down: "text-background/40", flat: "text-background/40" }[trend];
  return <span className={`mono text-sm font-bold ${c}`}>{m}</span>;
};

const CITY_FILTERS = ["ALL", "MUMBAI", "DELHI", "NCR", "BENGALURU", "HYDERABAD", "CHENNAI", "PUNE"] as const;

const RedColon = () => <span className="text-[hsl(var(--primary))]"> :</span>;

const HeaderLabel = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`mono text-[10px] uppercase tracking-[0.25em] text-background/60 ${className}`}>
    {children}<RedColon />
  </div>
);

// ─ MyRankBanner ───────────────────────────────────────────────────────────────────────────
const MyRankBanner = () => {
  const { deviceId, username, loading } = useDeviceIdentity();
  const [rank, setRank] = useState<{
    rank_national: number | null;
    rank_city: number | null;
    cans_month: number;
    city: string | null;
  } | null>(null);

  useEffect(() => {
    if (!deviceId) return;
    (supabase as any).rpc("get_my_rank", { p_device_id: deviceId }).then(({ data }: any) => {
      if (data) setRank(data as any);
    });
    // Refresh rank when user logs a can
    const ch = supabase.channel("my-rank")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "cans" }, () => {
         (supabase as any).rpc("get_my_rank", { p_device_id: deviceId }).then(({ data }: any) => {
          if (data) setRank(data as any);
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [deviceId]);

  if (loading || !username || !rank) return null;

  return (
    <div className="bg-ink border-y border-primary/20 py-3">
      <div className="container flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary" />
          <span className="mono text-[11px] uppercase tracking-[0.2em] text-background/50">you are</span>
          <span className="display text-primary text-xl">
            {rank.rank_national && rank.rank_national > 0 ? `#${rank.rank_national}` : "Unranked"}
          </span>
          <span className="mono text-[11px] uppercase tracking-[0.2em] text-background/40">
            nationally
            {rank.city ? ` · ${rank.city}` : ""}
            {rank.rank_city ? ` · #${rank.rank_city} in city` : ""}
          </span>
          <span className="mono text-[11px] text-background/30">
            {rank.cans_month} can{rank.cans_month !== 1 ? "s" : ""} this month
          </span>
        </div>
        <button
          onClick={openLogSip}
          className="mono text-[11px] uppercase tracking-[0.2em] text-primary border border-primary/40 px-3 py-1.5 hover:bg-primary hover:text-white transition"
        >
          + Log a sip
        </button>
      </div>
    </div>
  );
};

const Leaderboard = () => {
  const [city, setCity] = useState<(typeof CITY_FILTERS)[number]>("ALL");
  const [featIdx, setFeatIdx] = useState(0);
  const [slideDir, setSlideDir] = useState<"next" | "prev" | null>(null);
  const [animKey, setAnimKey] = useState(0);
  const [pulseTrend, setPulseTrend] = useState(false);
  const [liveRows, setLiveRows] = useState<Entry[] | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date>(new Date());

  useEffect(() => {
    // Trigger trend pulse once on mount
    const t = window.setTimeout(() => setPulseTrend(true), 250);
    return () => window.clearTimeout(t);
  }, []);

  // Fetch live leaderboard whenever the city filter changes.
  useEffect(() => {
    let cancelled = false;
    const cityArg = city === "ALL" ? null : city.charAt(0) + city.slice(1).toLowerCase();
    supabase
      .rpc("leaderboard_by_city", { _city: cityArg })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data || data.length === 0) {
          setLiveRows(null);
          return;
        }
        const mapped: Entry[] = (data as any[]).map((r, i) => ({
          rank: i + 1,
          name: (r.display_name as string) || (r.handle as string) || "Anonymous",
          handle: (r.handle as string) || `member${i + 1}`,
          city: (r.city as string) || "India",
          country: "India",
          flag: "🇮🇳",
          cans: Number(r.total_cans ?? 0),
          streak: Number(r.streak_days ?? 0),
          trend: i < 3 ? "up" : "flat",
        }));
        setLiveRows(mapped);
        setUpdatedAt(new Date());
      });

    // Live updates: when anyone logs a can, refetch.
    const channel = supabase
      .channel(`cans-${city}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "cans" }, () => {
        supabase.rpc("leaderboard_by_city", { _city: cityArg }).then(({ data }) => {
          if (cancelled || !data || data.length === 0) return;
          const mapped: Entry[] = (data as any[]).map((r, i) => ({
            rank: i + 1,
            name: (r.display_name as string) || (r.handle as string) || "Anonymous",
            handle: (r.handle as string) || `member${i + 1}`,
            city: (r.city as string) || "India",
            country: "India",
            flag: "🇮🇳",
            cans: Number(r.total_cans ?? 0),
            streak: Number(r.streak_days ?? 0),
            trend: i < 3 ? "up" : "flat",
          }));
          setLiveRows(mapped);
          setUpdatedAt(new Date());
        });
      })
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [city]);

  const rows = useMemo(() => {
    // Only show real data — empty state shown in UI when no rows
    return liveRows && liveRows.length > 0 ? liveRows : [];
  }, [liveRows]);

  const featuredList = rows.slice(0, 3);

  const goPrev = () => {
    setSlideDir("prev");
    setAnimKey((k) => k + 1);
    setFeatIdx((i) => (i - 1 + Math.max(featuredList.length, 1)) % Math.max(featuredList.length, 1));
  };
  const goNext = () => {
    setSlideDir("next");
    setAnimKey((k) => k + 1);
    setFeatIdx((i) => (i + 1) % Math.max(featuredList.length, 1));
  };

  const featured = featuredList[Math.min(featIdx, featuredList.length - 1)];
  const slideClass = slideDir === "next" ? "slide-in-right" : slideDir === "prev" ? "slide-in-left" : "";

  const updatedAgo = (() => {
    const mins = Math.max(0, Math.floor((Date.now() - updatedAt.getTime()) / 60000));
    if (mins < 1) return "JUST NOW";
    if (mins === 1) return "1 MIN AGO";
    return `${mins} MIN AGO`;
  })();

  return (
    <section id="leaderboard" className="bg-[#0D0D0D] text-background py-12 md:py-24">
      <div className="container px-4 md:px-8">
        {/* Eyebrow */}
        <div className="flex items-center gap-3">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[hsl(var(--primary))]" />
          <span className="mono text-[10px] uppercase tracking-[0.3em] text-background/70">
            01 — 2026 — TOP DRINKER UNFOLDING NOW
          </span>
        </div>
        <div className="rule-red-thin mt-3 mb-10" />

        {/* Featured member card — only when we have real data */}
        {featured && (
        <div className="relative">
          <button
            onClick={goPrev}
            aria-label="Previous"
            className="chev-ghost hidden md:flex absolute -left-6 top-1/2 -translate-y-1/2 h-12 w-12 items-center justify-center z-10"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            onClick={goNext}
            aria-label="Next"
            className="chev-ghost hidden md:flex absolute -right-6 top-1/2 -translate-y-1/2 h-12 w-12 items-center justify-center z-10"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <div className="overflow-hidden border-2 border-background/10 bg-[hsl(0_0%_8%)]">
            <div key={animKey} className={`grid grid-cols-12 ${slideClass}`}>
              <div className="col-span-12 md:col-span-3 border-b-2 md:border-b-0 md:border-r-2 border-background/10 bg-[hsl(0_0%_5%)] p-5 md:p-8 flex flex-col justify-between min-h-[140px] md:min-h-[220px]">
                <div className="display text-[hsl(var(--primary))] text-5xl md:text-8xl leading-none">
                  #{(featIdx + 1).toString().padStart(2, "0")}
                </div>
                <div className="mono text-[10px] uppercase tracking-[0.3em] text-background/60 mt-6 space-y-1">
                  <div>RANK · NATIONAL</div>
                  <div className="text-background/90">{featured.city.toUpperCase()}</div>
                  <div>{featured.streak}-DAY STREAK</div>
                </div>
              </div>
              <div className="col-span-12 md:col-span-9 p-5 md:p-8 flex flex-col justify-center">
                <div className="flex items-center gap-3 flex-wrap">
                  <h3 className="display text-[hsl(var(--primary))] text-2xl sm:text-4xl md:text-6xl leading-none">{featured.name.toUpperCase()}</h3>
                  <span className="border border-[hsl(var(--primary))] text-[hsl(var(--primary))] mono text-[9px] uppercase tracking-[0.3em] px-2 py-1">
                    {featIdx === 0 ? "LEADER" : `RANK #${featIdx + 1}`}
                  </span>
                </div>
                <p className="mt-6 mono text-sm leading-[1.7] text-background/75 max-w-2xl">
                  {featured.cans > 0
                    ? `${featured.cans} cans logged this month from ${featured.city}. holding the top spot.`
                    : `first on the board. nobody ahead. keep sipping.`}
                </p>
              </div>
            </div>
          </div>

          {/* Pill pagination */}
          <div className="flex items-center justify-center gap-2 mt-6">
            {Array.from({ length: Math.min(rows.length, 3) }).map((_, i) => (
              <span key={i} className={`dot-pill ${i === featIdx ? "is-active" : ""}`} />
            ))}
          </div>
        </div>
        )} {/* end featured */}

        {/* Filter chips */}
        <div className="mt-10 md:mt-16 flex flex-wrap gap-1.5 sm:gap-2">
          <span className="mono text-[10px] uppercase tracking-[0.3em] text-background/50 self-center mr-2">
            FILTER<RedColon />
          </span>
          {CITY_FILTERS.map((c) => {
            const active = city === c;
            return (
              <button
                key={c}
                onClick={() => setCity(c)}
                className={`chip-anim mono text-[9px] sm:text-[10px] uppercase tracking-[0.15em] sm:tracking-[0.25em] px-2.5 sm:px-4 py-1.5 sm:py-2 border-2 ${
                  active
                    ? "bg-[hsl(var(--primary))] text-white border-[hsl(var(--primary))]"
                    : "border-background/20 text-background/70 hover:border-background"
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>

        {/* Intel table */}
        <div className="mt-6 leaderboard-table-wrap">
          {/* Header row */}
          <div className="hidden sm:grid grid-cols-12 gap-4 px-2 py-3 items-center">
            <HeaderLabel className="col-span-1">RANK</HeaderLabel>
            <HeaderLabel className="col-span-5">MEMBER</HeaderLabel>
            <HeaderLabel className="col-span-2">CITY</HeaderLabel>
            <HeaderLabel className="col-span-1 text-center">STREAK</HeaderLabel>
            <HeaderLabel className="col-span-2 text-right">CANS</HeaderLabel>
            <div className="col-span-1 text-right mono text-[10px] uppercase tracking-[0.25em] text-background/60">TREND</div>
          </div>
          <div className="rule-red-thin hidden sm:block" />

          {/* Mobile-friendly rule */}
          <div className="rule-red-thin sm:hidden" />

          {rows.length === 0 ? (
            <div className="py-16 flex flex-col items-center gap-4 text-center">
              <div className="display text-4xl text-background/20">0</div>
              <p className="mono text-xs uppercase tracking-[0.25em] text-background/40">
                No one ranked in {city === "ALL" ? "India" : city.toLowerCase()} yet.
              </p>
              <p className="mono text-[11px] text-background/30 max-w-xs">
                Be the first sipper. Log a can and claim the #1 spot.
              </p>
              <button
                onClick={openLogSip}
                className="mt-2 mono text-[11px] uppercase tracking-[0.2em] text-primary border border-primary/40 px-4 py-2 hover:bg-primary hover:text-white transition"
              >
                Log your first sip →
              </button>
            </div>
          ) : (
            rows.map((e, idx) => (
              <div
                key={e.handle}
                className="row-hover hidden sm:grid grid-cols-12 gap-4 items-center px-2 py-4 border-b border-primary/15"
              >
                <div className="col-span-1 display text-2xl text-background">
                  #{e.rank.toString().padStart(2, "0")}
                </div>
                <div className="col-span-5 flex items-center gap-3">
                  <div>
                    <div className="font-bold uppercase tracking-wide text-background flex items-center gap-2">
                      {e.name}
                      {idx === 0 && city === "ALL" && (
                        <span className="border border-[hsl(var(--primary))] text-[hsl(var(--primary))] mono text-[8px] uppercase tracking-[0.3em] px-1.5 py-0.5">
                          LEADER
                        </span>
                      )}
                    </div>
                    <div className="mono text-[10px] text-background/50">@{e.handle}</div>
                  </div>
                </div>
                <div className="col-span-2 mono text-xs uppercase tracking-widest text-background/70">{e.city}</div>
                <div className="col-span-1 text-center mono text-xs text-background/70">{e.streak}d</div>
                <div className="col-span-2 text-right">
                  <span className="display text-2xl text-background">{e.cans}</span>
                </div>
                <div className="col-span-1 text-right">
                  <span
                    className={`inline-block ${pulseTrend && e.trend === "up" ? "trend-pulse" : ""}`}
                    style={{ animationDelay: `${idx * 80}ms` }}
                  >
                    <TrendArrow trend={e.trend} />
                  </span>
                </div>
              </div>
            )).concat(
              rows.map((e, idx) => (
                <div
                  key={`m-${e.handle}`}
                  className="sm:hidden flex items-center gap-3 px-2 py-3 border-b border-primary/15"
                >
                  <div className="display text-xl text-background shrink-0 w-10">
                    #{e.rank.toString().padStart(2, "0")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold uppercase tracking-wide text-sm text-background flex items-center gap-2 truncate">
                      {e.name}
                      {idx === 0 && city === "ALL" && (
                        <span className="border border-[hsl(var(--primary))] text-[hsl(var(--primary))] mono text-[7px] uppercase tracking-[0.2em] px-1 py-0.5 shrink-0">
                          LEADER
                        </span>
                      )}
                    </div>
                    <div className="mono text-[10px] text-background/50 truncate">@{e.handle} · {e.city} · {e.streak}d</div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="display text-xl text-background">{e.cans}</span>
                    <span className={`ml-1 inline-block ${pulseTrend && e.trend === "up" ? "trend-pulse" : ""}`}>
                      <TrendArrow trend={e.trend} />
                    </span>
                  </div>
                </div>
              ))
            )
          )}

          {/* Updated timestamp */}
          <div className="mt-4 flex justify-end">
            <span className="mono text-[11px] text-[#888] uppercase tracking-[0.2em]">
              UPDATED<RedColon /> {updatedAgo}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

const LogPanel = () => {
  const [cans, setCans] = useState("");
  const [paste, setPaste] = useState("");
  const { userId, loading: identityLoading } = useDeviceIdentity();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  // All visitors already have an identity — no redirect needed
  const requireAuth = () => {
    if (userId) return true;
    if (!identityLoading) toast.error("Identity not ready yet, try again.");
    return false;
  };

  const insertCans = async (count: number, source: "manual" | "scan" = "manual") => {
    if (!requireAuth()) return;
    if (count < 1) return;
    setSubmitting(true);
    const { error } = await supabase.from("cans").insert({
      user_id: userId!,
      count,
      source,
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message || "Could not log cans.");
      return;
    }
    toast.success(`Logged ${count} can${count === 1 ? "" : "s"}.`);
  };

  const parsed = useMemo(() => {
    if (!paste.trim()) return 0;
    // Live detection: matches "diet coke", "diet-coke", "DC 300ml", "DC 750ml"
    const lines = paste.toLowerCase().split(/\n|,/);
    let count = 0;
    lines.forEach((l) => {
      const isDC =
        l.includes("diet coke") ||
        l.includes("diet-coke") ||
        /\bdc\s*\d+\s*ml\b/.test(l);
      if (isDC) {
        const m = l.match(/(\d+)\s*[x×*]?/);
        count += m ? parseInt(m[1]) : 1;
      }
    });
    return count;
  }, [paste]);

  // Animate the digit on each change
  const [pop, setPop] = useState(0);
  const prev = useRef(parsed);
  useEffect(() => {
    if (parsed !== prev.current) {
      setPop((p) => p + 1);
      prev.current = parsed;
    }
  }, [parsed]);

  const submitDisabled = parsed < 1;

  return (
    <section id="log-a-can" className="bg-ink py-12 md:py-24 text-background">
      <div className="container grid gap-8 md:gap-12 md:grid-cols-12 px-4 md:px-0">
        <div className="md:col-span-5">
          <div className="inline-flex items-center gap-3 mb-4 border border-background/30 px-3 py-1.5">
            <Zap className="h-3 w-3 text-primary" />
            <span className="mono text-[10px] uppercase tracking-[0.3em] text-background/70">04 — log it. own it.</span>
          </div>
          <h2 className="display text-3xl sm:text-5xl md:text-6xl">Every. Can. Counts.</h2>
          <p className="mt-4 text-background/70">
            scan at checkout. paste your blinkit order. or just type a number
            like a normal person. we auto-detect Diet Coke from Zepto, Swiggy
            Instamart, Amazon Fresh. the math is on us.
          </p>

          <div className="mt-8 space-y-3">
            {[
              { i: ScanLine, t: "Scan the barcode", d: "Point camera at the can. One tap. Done. It just works." },
              { i: ClipboardPaste, t: "Paste your order", d: "Copy your Zepto / Blinkit receipt. We find the Diet Cokes. You get the points." },
              { i: Activity, t: "Type it in", d: "Had 3 cans at a party? Just hit +3. No proof needed (yet)." },
            ].map(({ i: I, t, d }) => (
              <div key={t} className="flex gap-4 border border-background/15 p-4">
                <I className="h-5 w-5 mt-0.5 text-primary shrink-0" />
                <div>
                  <div className="font-bold uppercase tracking-wide text-sm">{t}</div>
                  <div className="text-xs text-background/60">{d}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="md:col-span-7">
          <Tabs defaultValue="paste" className="w-full">
            <TabsList className="rounded-none bg-transparent p-0 border-b border-background/20 h-auto w-full justify-start gap-0">
              {["paste", "manual", "scan"].map((v, i) => (
                <TabsTrigger key={v} value={v} className={`rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-background bg-transparent text-background/60 uppercase font-bold tracking-wide px-6 py-3`}>
                  {["Paste order", "Manual", "Scan"][i]}
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="paste" className="mt-6">
              <label className="text-xs uppercase tracking-widest text-background/60">Paste from Blinkit / Swiggy / Zepto</label>
              <Textarea
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
                placeholder={"Order #4821\n2 x Diet Coke 300ml Can\n1 x Bread Loaf\n6 x Diet Coke 750ml Bottle"}
                className="mt-2 min-h-[200px] rounded-none border-background/20 bg-background/5 text-background mono text-sm focus-visible:ring-primary"
              />
              <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-background/15 p-4">
                <div className="min-w-0">
                  <div className="text-xs uppercase tracking-widest text-background/60">Detected Diet Cokes</div>
                  <div key={`d-${pop}`} className="display text-4xl text-primary digit-pop tabular-nums">{parsed}</div>
                </div>
                <div>
                  <div className="text-xs uppercase tracking-widest text-background/60">Est. calories</div>
                  <div key={`k-${pop}`} className="display text-4xl digit-pop tabular-nums">{parsed * 1}<span className="text-sm text-background/50"> kcal</span></div>
                </div>
                <Button
                  disabled={submitDisabled}
                  onClick={async () => {
                    await insertCans(parsed, "manual");
                    setPaste("");
                  }}
                  className={`cta-brutal rounded-none bg-primary uppercase font-bold shadow-pop-red transition ${submitDisabled ? "opacity-50 cursor-not-allowed hover:bg-primary" : ""}`}
                >
                  {submitting ? "…" : "Submit"}
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="manual" className="mt-6">
              <label className="text-xs uppercase tracking-widest text-background/60">How many today?</label>
              <div className="mt-2 flex gap-3">
                <Input value={cans} onChange={(e) => setCans(e.target.value)} type="number" min={1} max={50} placeholder="e.g. 4"
                  className="rounded-none border-background/20 bg-background/5 text-background h-14 display text-2xl focus-visible:ring-primary" />
                <Button
                  onClick={async () => {
                    const n = parseInt(cans, 10);
                    if (!Number.isFinite(n) || n < 1) {
                      toast.error("Enter a number 1–50.");
                      return;
                    }
                    await insertCans(Math.min(50, n), "manual");
                    setCans("");
                  }}
                  disabled={submitting}
                  className="rounded-none bg-primary uppercase font-bold h-14 px-8 shadow-pop-red disabled:opacity-50"
                >
                  {submitting ? "…" : "Add"}
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {[1, 2, 3, 6, 12, 24].map((n) => (
                  <button key={n} onClick={() => setCans(String(n))} className="border border-background/20 px-4 py-2 text-xs uppercase tracking-widest hover:bg-primary hover:border-primary">
                    +{n}
                  </button>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="scan" className="mt-6">
              <div className="border-2 border-dashed border-background/25 p-6 sm:p-12 text-center">
                <ScanLine className="mx-auto h-16 w-16 text-primary fizz" />
                <div className="display mt-4 text-2xl">AI Can Scanner</div>
                <p className="mt-2 text-sm text-background/60">Snap or upload a photo of your Diet Coke can(s). AI counts them automatically.</p>
                <Button
                  onClick={() => (userId ? openLogSip() : navigate("/auth?next=/%3Fscan%3D1"))}
                  className="mt-6 rounded-none bg-primary uppercase font-bold shadow-pop-red hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition"
                >
                  <Camera className="mr-2 h-4 w-4" /> Open scanner
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </section>
  );
};

const Reward = () => (
  <section id="reward" className="bg-gradient-red py-24 text-primary-foreground">
    <div className="container grid items-center gap-12 md:grid-cols-2">
      <div>
        <div className="inline-flex items-center gap-3 mb-4 border border-primary-foreground/40 px-3 py-1.5">
          <Gift className="h-3 w-3" />
          <span className="mono text-[10px] uppercase tracking-[0.3em]">02 — the bag at the end</span>
        </div>
        <h2 className="display text-5xl md:text-7xl leading-[0.95]">A full crate.<br />Every month.<br />For #1.</h2>
        <p className="mt-6 max-w-lg text-primary-foreground/80">
          The top contributor on the worldwide board at month-end gets a full crate of Diet Coke
          shipped to their door. We also profile their habits in a public "Fan of the Month" report.
        </p>
        <div className="mt-8 grid grid-cols-3 gap-4 max-w-md">
          {[
            { k: "24", v: "Cans / crate" },
            { k: "7",  v: "Indian metros" },
            { k: "1", v: "Winner / month" },
          ].map((s) => (
            <div key={s.v} className="border p-3" style={{ background: "rgba(13,13,13,0.4)", borderColor: "rgba(255,255,255,0.15)" }}>
              <div className="display text-3xl">{s.k}</div>
              <div className="text-[10px] uppercase tracking-widest text-primary-foreground/70">{s.v}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="relative">
        <div className="border-2 border-primary-foreground bg-ink p-8 text-background shadow-pop">
          <div className="text-xs uppercase tracking-widest text-background/60">April 2026 Winner Spotlight</div>
          <div className="mt-3 display text-3xl">Priya Iyer</div>
          <div className="mono text-xs text-background/60">@blrfizz • Bengaluru</div>

          <div className="mt-8 grid grid-cols-2 gap-6">
            <div>
              <div className="display text-5xl text-primary">203</div>
              <div className="text-xs uppercase tracking-widest text-background/60">cans logged</div>
            </div>
            <div>
              <div className="display text-5xl">6.8</div>
              <div className="text-xs uppercase tracking-widest text-background/60">avg cans/day</div>
            </div>
            <div>
              <div className="display text-5xl">203</div>
              <div className="text-xs uppercase tracking-widest text-background/60">total kcal</div>
            </div>
            <div>
              <div className="display text-5xl">3:42<span className="text-sm">pm</span></div>
              <div className="text-xs uppercase tracking-widest text-background/60">peak fizz hour</div>
            </div>
          </div>

          <div className="mt-8 border-t border-background/15 pt-6">
            <div className="text-xs uppercase tracking-widest text-background/60">Top sources</div>
            <div className="mt-3 space-y-2">
              {[
                { l: "Zepto / Blinkit", v: 58 },
                { l: "Kirana scans",    v: 27 },
                { l: "Manual log",      v: 15 },
              ].map((r) => (
                <div key={r.l}>
                  <div className="flex justify-between text-xs"><span>{r.l}</span><span className="mono">{r.v}%</span></div>
                  <div className="mt-1 h-1.5 bg-background/10"><div className="h-full bg-primary" style={{ width: `${r.v}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
);

const Insights = () => (
  <section id="insights" className="bg-background py-24">
    <div className="container">
      <div className="inline-flex items-center gap-3 mb-4 border border-ink/20 px-3 py-1.5">
        <BarChart3 className="h-3 w-3 text-primary" />
        <span className="mono text-[10px] uppercase tracking-[0.3em] text-ink/70">06 — Community pulse</span>
      </div>
      <h2 className="display text-5xl md:text-6xl">India is fizzing. loudly.</h2>

      <div className="mt-12 grid gap-px bg-ink border-2 border-ink md:grid-cols-4">
        {[
          { i: Users,  k: "63 / 100", v: "Founding seats claimed", s: "37 spots before lockout" },
          { i: Flame,  k: "4,812",    v: "Cans logged. 30 days.",  s: "+22% week on week" },
          { i: Globe2, k: "7",        v: "Indian metros live",    s: "Mumbai to Chennai" },
          { i: Target, k: "12.3",     v: "Avg cans per week",     s: "per active sipper" },
        ].map(({ i: I, k, v, s }) => (
          <div key={v} className="bg-background p-8">
            <I className="h-5 w-5 text-primary" />
            <div className="display mt-6 text-4xl">{k}</div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground mt-1">{v}</div>
            <div className="mono mt-3 text-xs text-primary">{s}</div>
          </div>
        ))}
      </div>

      <div className="mt-12 grid gap-8 md:grid-cols-2">
        <div className="border-2 border-ink p-8">
          <div className="text-xs uppercase tracking-widest text-muted-foreground">Top cities · this month</div>
          <div className="mt-6 space-y-4">
            {[
              { c: "Mumbai",    v: 1184, pct: 100 },
              { c: "Bengaluru", v:  967, pct:  82 },
              { c: "Delhi",     v:  812, pct:  69 },
              { c: "Hyderabad", v:  641, pct:  54 },
              { c: "Chennai",   v:  528, pct:  45 },
              { c: "Pune",      v:  447, pct:  38 },
              { c: "NCR",       v:  233, pct:  20 },
            ].map((r) => (
              <div key={r.c}>
                <div className="flex justify-between text-sm">
                  <span className="font-bold uppercase tracking-wide">{r.c}</span>
                  <span className="mono">{r.v.toLocaleString()} cans</span>
                </div>
                <div className="mt-2 h-2 bg-secondary"><div className="h-full bg-primary" style={{ width: `${r.pct}%` }} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className="border-2 border-ink p-8 bg-ink text-background">
          <div className="text-xs uppercase tracking-widest text-background/60">When India drinks · IST</div>
          <div className="mt-6 grid grid-cols-12 gap-1 items-end h-40">
            {Array.from({ length: 24 }).map((_, h) => {
              const v = Math.round(20 + 70 * Math.abs(Math.sin((h - 4) / 5)));
              return (
                <div key={h} className="flex flex-col items-center gap-1 col-span-1">
                  <div className="w-full bg-primary" style={{ height: `${v}%` }} />
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex justify-between mono text-[10px] text-background/50">
            <span>00</span><span>06</span><span>12</span><span>18</span><span>23</span>
          </div>
          <div className="mt-4 text-xs text-background/70">Peak sip hour: <span className="text-primary font-bold">3pm IST</span>. post-lunch, pre-nap, very valid.</div>
        </div>
      </div>
    </div>
  </section>
);

const REASON_META: Record<Disqualification, { label: string; icon: typeof Ban }> = {
  "cooldown":              { label: "Cooldown (recent winner)", icon: Clock },
  "min-activity":          { label: "Below min activity",       icon: AlertTriangle },
  "flagged":               { label: "Flagged — anti-cheat",     icon: Ban },
  "won-global-this-month": { label: "Won global this month",    icon: Trophy },
};

const Eligibility = () => {
  return <EligibilityInner />;
};

const CrateExtras = ({ leaderCans, runnerCans }: { leaderCans: number; runnerCans: number }) => {
  const lead = Math.max(0, leaderCans - runnerCans);
  const pct = Math.min(100, Math.max(8, Math.round((lead / Math.max(1, leaderCans)) * 100)));

  // Time remaining until end of current month
  const [remaining, setRemaining] = useState(() => calcMonthRemaining());
  useEffect(() => {
    const id = window.setInterval(() => setRemaining(calcMonthRemaining()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="mt-6 space-y-5">
      <div>
        <div className="flex items-center justify-between mono text-[10px] uppercase tracking-[0.25em] text-background/60">
          <span>LEAD MARGIN<span className="text-[hsl(var(--primary))]"> :</span></span>
          <span className="text-[11px] text-background/80">{pct}%</span>
        </div>
        <div className="mt-2 h-1 w-full bg-[#2A2A2A]">
          <div className="h-full bg-[hsl(var(--primary))]" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div>
        <div className="mono text-[10px] uppercase tracking-[0.25em] text-background/60">TIME LEFT IN MAY</div>
        <div className="mt-1 mono text-2xl text-background tabular-nums">
          {String(remaining.days).padStart(2, "0")}<span className="text-[#888]">d</span>{" "}
          {String(remaining.hours).padStart(2, "0")}<span className="text-[#888]">h</span>{" "}
          {String(remaining.minutes).padStart(2, "0")}<span className="text-[#888]">m</span>
        </div>
      </div>
    </div>
  );
};

function calcMonthRemaining() {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
  const ms = Math.max(0, end.getTime() - now.getTime());
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  return { days, hours, minutes };
}

const EligibilityInner = () => {
  const { global, regional, evaluated } = resolveMonthlyWinners(MOCK_CONTENDERS);
  const eligibleCount = evaluated.filter((e) => e.eligible).length;

  return (
    <section id="eligibility" className="bg-[#0D0D0D] text-background py-24 border-t-2 border-ink">
      <div className="container">
        <div className="mb-10 flex items-end justify-between flex-wrap gap-4">
          <div>
            <div className="inline-flex items-center gap-3 mb-4 border border-background/30 px-3 py-1.5">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[hsl(var(--primary))]" />
              <ShieldCheck className="h-3 w-3 text-primary" />
              <span className="mono text-[10px] uppercase tracking-[0.3em] text-background/70">03 — Reward rules</span>
            </div>
            <h2 className="display text-5xl md:text-7xl text-background">Who eats. How.</h2>
            <p className="mt-3 max-w-xl text-[#888]">
              month end. one global crate winner. one city shoutout per metro.
              tie-breakers, cooldowns and anti-cheat run automatically. the
              algorithm does not have feelings.
            </p>
          </div>
          <div className="mono text-xs uppercase tracking-widest text-[#888]">
            {eligibleCount}/{evaluated.length} contenders eligible
          </div>
        </div>

        {/* Rules grid */}
        <div className="grid gap-3 md:grid-cols-4 mb-12">
          {[
            { k: "3 mo",   v: "Winner cooldown",  d: "You ate last month. let someone else." },
            { k: "1",      v: "Prize per user",   d: "Global winner sits out the regional." },
            { k: "50+",    v: "Min cans to qualify", d: "Below 50 you're not even in the game." },
            { k: "4-step", v: "Tie-breakers",     d: "Cans. streak. loyalty. handle. in that order." },
          ].map((r) => (
            <div key={r.v} className="bg-[#1A1A1A] p-8 border" style={{ borderColor: "#2A2A2A", borderTop: "1px solid hsl(var(--primary))" }}>
              <div className="display text-4xl text-[hsl(var(--primary))]">{r.k}</div>
              <div className="text-xs uppercase tracking-widest text-background mt-2">{r.v}</div>
              <div className="text-xs text-[#888] mt-3">{r.d}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-8 md:grid-cols-2">
          {/* Global winner */}
          <div className="border-2 border-ink p-8 bg-ink text-background">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-widest text-background/60">Global crate — May 2026</span>
              <Crown className="h-5 w-5 text-background" />
            </div>
            {global ? (
              <>
                <div className="mt-6 flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center bg-primary text-2xl">{global.winner.flag}</div>
                  <div>
                    <div className="display text-3xl">{global.winner.name}</div>
                    <div className="mono text-xs text-background/60">@{global.winner.handle} • {global.winner.region}</div>
                  </div>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-4 border-t border-background/15 pt-6">
                  <div>
                    <div className="display text-3xl text-primary">{global.winner.cans}</div>
                    <div className="text-xs uppercase tracking-widest text-background/60">cans</div>
                  </div>
                  <div>
                    <div className="display text-3xl">{global.winner.streak}</div>
                    <div className="text-xs uppercase tracking-widest text-background/60">day streak</div>
                  </div>
                </div>
                <CrateExtras leaderCans={global.winner.cans} runnerCans={global.runnerUp?.cans ?? Math.round(global.winner.cans * 0.9)} />
                {global.tieBrokenBy && (
                  <div className="mt-6 flex items-center gap-2 border border-dashed border-primary/60 p-3">
                    <AlertTriangle className="h-4 w-4 text-primary" />
                    <span className="text-xs uppercase tracking-widest">
                      Tie broken by <span className="text-primary font-bold">{global.tieBrokenBy}</span>
                      {global.runnerUp && <> over @{global.runnerUp.handle}</>}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <div className="mt-6 text-background/60">No eligible global winner this month.</div>
            )}
          </div>

          {/* Regional winners */}
          <div className="border border-[#2A2A2A] bg-[#1A1A1A] p-8">
            <div className="text-xs uppercase tracking-widest text-[#888]">Regional shoutouts</div>
            <div className="mt-6 divide-y divide-background/10">
              {regional.map((r) => (
                <div key={r.scope} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center bg-[#0D0D0D] text-lg">{r.winner.flag}</div>
                    <div>
                      <div className="font-bold uppercase tracking-wide text-sm text-background">{r.scope}</div>
                      <div className="mono text-xs text-[#888]">@{r.winner.handle}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="display text-xl text-background">{r.winner.cans}</div>
                    {r.tieBrokenBy && (
                      <div className="mono text-[10px] uppercase text-primary">tie: {r.tieBrokenBy}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Disqualification ledger */}
        <div className="mt-12 border border-[#2A2A2A]">
          <div className="grid grid-cols-12 gap-4 border-b border-[#2A2A2A] bg-[#1A1A1A] px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-background/80">
            <div className="col-span-1">Status</div>
            <div className="col-span-4">Member</div>
            <div className="col-span-2">Region</div>
            <div className="col-span-2 text-right">Cans</div>
            <div className="col-span-3">Verdict</div>
          </div>
          {evaluated.map((c) => {
            const Icon = c.eligible ? CheckCircle2 : (c.reason ? REASON_META[c.reason].icon : XCircle);
            return (
              <div key={c.userId} className="grid grid-cols-12 gap-4 border-b border-background/10 px-6 py-3 items-center bg-[#0D0D0D]">
                <div className="col-span-1">
                  <Icon className={`h-4 w-4 ${c.eligible ? "text-primary" : "text-[#888]"}`} />
                </div>
                <div className="col-span-4 flex items-center gap-2">
                  <span className="text-lg">{c.flag}</span>
                  <div>
                    <div className="text-sm font-bold uppercase tracking-wide text-background">{c.name}</div>
                    <div className="mono text-xs text-[#888]">@{c.handle}</div>
                  </div>
                </div>
                <div className="col-span-2 mono text-xs text-background/80">{c.region}</div>
                <div className="col-span-2 text-right mono text-sm text-background">{c.cans}</div>
                <div className="col-span-3 text-xs uppercase tracking-widest">
                  {c.eligible
                    ? <span className="text-primary font-bold">Eligible</span>
                    : <span className="text-[#888]">{c.reason && REASON_META[c.reason].label}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

const About = () => (
  <section id="about" className="bg-secondary py-24">
    <div className="container grid gap-12 md:grid-cols-2">
      <div>
        <h2 className="display text-5xl md:text-6xl">Built for the believers.</h2>
        <p className="mt-6 text-muted-foreground max-w-lg">
          Can Gang is a fan-built community — not affiliated with The Coca-Cola Company.
          We celebrate Diet Coke obsession, responsibly. All consumption stats are self-reported
          and meant for fun ranking, not medical advice.
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Button className="rounded-none bg-ink text-background uppercase font-bold shadow-pop">Read the manifesto</Button>
          <Button variant="outline" className="rounded-none border-2 border-ink uppercase font-bold">Privacy & data</Button>
        </div>
      </div>

      <div className="grid gap-4">
        {[
          { i: ShieldCheck, t: "Privacy first", d: "Order pastes are parsed in YOUR browser. We store totals only. Your Zepto address stays with you." },
          { i: Calendar, t: "Monthly resets", d: "Board resets on the 1st. Lifetime stats stay on your profile forever. The archive never lies." },
          { i: Target, t: "Anti-cheat is real", d: "Suspicious spikes get flagged. Crate winners verify with a 30-second selfie vid. Yes really." },
        ].map(({ i: I, t, d }) => (
          <div key={t} className="border-2 border-ink bg-background p-6 flex gap-4">
            <I className="h-6 w-6 text-primary shrink-0" />
            <div>
              <div className="display text-lg">{t}</div>
              <div className="text-sm text-muted-foreground mt-1">{d}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);


const Footer = () => (
  <footer className="bg-ink py-12 text-background">
    <div className="container flex flex-wrap items-center justify-between gap-6">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-6 items-center justify-center bg-primary">
          <svg viewBox="0 0 20 32" fill="none" className="h-4 w-3" aria-hidden>
            <rect x="2" y="6" width="16" height="20" rx="1" fill="white" opacity="0.95"/>
            <rect x="3" y="2" width="14" height="5" rx="1" fill="white" opacity="0.6"/>
            <rect x="3" y="25" width="14" height="5" rx="1" fill="white" opacity="0.6"/>
            <rect x="2" y="14" width="16" height="5" fill="hsl(0 100% 48%)" opacity="0.85"/>
            <rect x="8" y="0" width="4" height="3" rx="0.5" fill="white" opacity="0.5"/>
          </svg>
        </div>
        <span className="display text-lg">CAN GANG</span>
      </div>
      <div className="mono text-xs text-background/50 uppercase tracking-widest">
        fan-made. india closed beta. not affiliated with The Coca-Cola Company. © 2026
      </div>
    </div>
  </footer>
);

// ────────────────────────────────────────────────────────────────────────────
// FAN RITUALS — when the world actually pops a can
// ────────────────────────────────────────────────────────────────────────────
const RITUALS = [
  { icon: Sunrise, label: "Morning",   time: "06:00", hour: 6,  quote: "first sip hits different", baseCans: 4200, desc: "crack one before the group chat wakes up. you earned it." },
  { icon: Sun,     label: "Midday",    time: "12:00", hour: 12, quote: "lunch + Diet Coke = locked in", baseCans: 7820, desc: "the combo that never misses. every. single. time." },
  { icon: Sunset,  label: "Afternoon", time: "15:00", hour: 15, quote: "peak fizz hour confirmed", baseCans: 6710, desc: "3pm slump? diet coke. problem solved. no notes." },
  { icon: Moon,    label: "Night",     time: "22:00", hour: 22, quote: "doom-scroll + cold can",   baseCans: 4380, desc: "late night, blue light, red can. the holy trinity." },
] as const;

function activeRitualIndex() {
  const h = new Date().getHours();
  // window assignment: 0–9 morning, 10–13 midday, 14–18 afternoon, 19–23 night, 0–5 night
  if (h >= 5 && h < 10) return 0;
  if (h >= 10 && h < 14) return 1;
  if (h >= 14 && h < 19) return 2;
  return 3;
}

const RitualCard = ({
  data, isActive,
}: { data: typeof RITUALS[number]; isActive: boolean }) => {
  const { icon: I, label, time, quote, baseCans, desc } = data;
  const [count, setCount] = useState<number>(baseCans);
  const [pop, setPop] = useState(0);
  useEffect(() => {
    if (!isActive) return;
    const id = window.setInterval(() => {
      setCount((c) => c + 1 + Math.floor(Math.random() * 3));
      setPop((p) => p + 1);
    }, 3500);
    return () => window.clearInterval(id);
  }, [isActive]);

  return (
    <div
      className={`relative bg-ink p-8 flex flex-col gap-5 transition-colors ${
        isActive ? "border border-[hsl(var(--primary))]" : "border border-transparent"
      }`}
    >
      {isActive && (
        <span className="absolute top-3 left-3 h-1.5 w-1.5 rounded-full bg-[hsl(var(--primary))]" />
      )}
      <div className="flex items-center justify-between">
        <I className="h-5 w-5 text-primary" />
        <span className="mono text-[11px] uppercase tracking-[0.3em] text-[hsl(var(--primary))]">{time}</span>
      </div>
      <div>
        <div className="mono text-[10px] uppercase tracking-[0.3em] text-background/60">{label}</div>
        <div className="display text-xl text-background mt-2 leading-tight">"{quote}"</div>
      </div>
      <div className="mt-auto">
        <div key={pop} className="display text-4xl text-[hsl(var(--primary))] mono tabular-nums digit-pop">
          {count.toLocaleString()}
        </div>
        <div className="mono text-[10px] uppercase tracking-[0.25em] text-background/50 mt-1">CANS</div>
        <div className="text-[12px] text-[#888] mt-3">{desc}</div>
      </div>
    </div>
  );
};

const FanRituals = () => {
  const [activeIdx, setActiveIdx] = useState(activeRitualIndex);
  useEffect(() => {
    const id = window.setInterval(() => setActiveIdx(activeRitualIndex()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section id="rituals" className="bg-ink py-24 text-background border-t-2 border-ink">
      <div className="container">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-3 mb-4 border border-background/30 px-3 py-1.5">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[hsl(var(--primary))]" />
            <Flame className="h-3 w-3 text-primary" />
            <span className="mono text-[10px] uppercase tracking-[0.3em] text-background/70">05 — Fan rituals</span>
          </div>
          <h2 className="display text-5xl md:text-7xl leading-[0.95]">
            <span className="block">when we sip.</span>
            <span className="block">we sip hard.</span>
          </h2>
          <p className="mt-6 max-w-xl text-[#888]">
            can timestamps aggregated across the india beta. four windows.
            one national rhythm. the exact hours your people are popping.
          </p>
        </div>

        <div className="mt-14 grid gap-3 md:grid-cols-4">
          {RITUALS.map((r, i) => (
            <RitualCard key={r.label} data={r} isActive={i === activeIdx} />
          ))}
        </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-background/15 pt-6">
        <div className="mono text-[10px] uppercase tracking-[0.3em] text-background/50">
          Source. 63 founding members. last 30 days.
        </div>
        <div className="mono text-[10px] uppercase tracking-[0.3em] text-background/50">
          IST · 7 metros
        </div>
      </div>
    </div>
    </section>
  );
};

const Index = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [logSipOpen, setLogSipOpen] = useState(false);
  const [params, setParams] = useSearchParams();
  const { isNew, loading: identityLoading } = useDeviceIdentity();
  const navigate = useNavigate();
  useGsapPlayful();
  useLenis();

  // Gate: new devices must go through onboarding before seeing the app
  useEffect(() => {
    if (!identityLoading && isNew) {
      navigate("/welcome", { replace: true });
    }
  }, [isNew, identityLoading, navigate]);

  // Listen for openLogSip() events from anywhere on the page.
  useEffect(() => {
    const handler = () => setLogSipOpen(true);
    window.addEventListener("fc:open-log-sip", handler);
    return () => window.removeEventListener("fc:open-log-sip", handler);
  }, []);

  // Real-time toast: someone just logged a can
  useEffect(() => {
    const ch = supabase
      .channel("global-cans-toast")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "cans" }, async (payload: any) => {
        const userId = payload.new?.user_id;
        if (!userId) return;
        // Fetch handle + city for this user
        const { data } = await (supabase as any)
          .from("device_identities")
          .select("username, city")
          .eq("user_id", userId as any)
          .single();
        if (!data) return;
        const count = payload.new?.count ?? 1;
        const loc = (data as any).city ? ` · ${(data as any).city}` : "";
        toast(`🥤 ${(data as any).username}${loc} just logged ${count} can${count !== 1 ? "s" : ""}`, {
          duration: 4000,
          className: "mono text-xs uppercase tracking-widest",
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  // Auto-open after auth redirect with ?scan=1
  useEffect(() => {
    if (params.get("scan") === "1") {
      setLogSipOpen(true);
      const next = new URLSearchParams(params);
      next.delete("scan");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll("main > section")) as HTMLElement[];
    sections.forEach((s) => s.classList.add("reveal"));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            (e.target as HTMLElement).classList.add("is-visible");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);
  return (
    <main className="min-h-screen">
      <Nav onOpenMenu={() => setMenuOpen(true)} />
      <FloatingCan />
      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
      <LogSipModal open={logSipOpen} onOpenChange={setLogSipOpen} />
      <Ticker />
      <MyRankBanner />
      <Hero />
      <Leaderboard />
      <Reward />
      <FanRituals />
      <Waitlist />
      <About />
      <Footer />
    </main>
  );
};

export default Index;
