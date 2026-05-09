import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PageShell } from "@/components/app/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { useDeviceIdentity } from "@/hooks/useDeviceIdentity";
import { Crown, Flame, Zap, Calendar, Globe2, MapPin, Gift, Check, Lock } from "lucide-react";

type Row = {
  user_id: string;
  display_name: string | null;
  handle: string | null;
  city: string | null;
  avatar_url: string | null;
  total_cans: number;
  streak_days: number;
  last_logged_at: string | null;
};

type MonthRow = {
  user_id: string;
  display_name: string | null;
  handle: string | null;
  city: string | null;
  avatar_url: string | null;
  total_cans: number;
  total_calories: number;
  active_days: number;
  last_logged_at: string | null;
};

const CITIES = ["ALL", "Mumbai", "Delhi", "NCR", "Bengaluru", "Hyderabad", "Chennai", "Pune"];

type Tab = "month" | "all";
type Scope = "global" | "region";

const Leaderboard = () => {
  const [params, setParams] = useSearchParams();
  const initialTab: Tab = params.get("tab") === "all" ? "all" : "month";
  const initialScope: Scope = params.get("scope") === "region" ? "region" : "global";
  const initialCity = params.get("city") || "ALL";
  const { userId } = useDeviceIdentity();
  const myCity = "";
  const [tab, setTab] = useState<Tab>(initialTab);
  const [scope, setScope] = useState<Scope>(initialScope);
  const [city, setCity] = useState<string>(initialCity);
  const [rows, setRows] = useState<Row[]>([]);
  const [monthRows, setMonthRows] = useState<MonthRow[]>([]);
  const [me, setMe] = useState<{ total_cans: number; total_calories: number; active_days: number; rank: number } | null>(null);
  const [pulse, setPulse] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.set("tab", tab);
      next.set("scope", scope);
      if (scope === "region" && city !== "ALL") next.set("city", city);
      else next.delete("city");
      return next;
    }, { replace: true });
  }, [tab, scope, city, setParams]);

  // Load the signed-in user's city to seed the Region scope
  // Initial city logic
  useEffect(() => {
    if (initialScope === "region" && initialCity === "ALL" && myCity) {
      setCity(myCity);
    }
  }, [myCity]);

  const load = async () => {
    const _city = scope === "global" ? null : (city === "ALL" ? null : city);
    if (tab === "month") {
      const [{ data }, mine] = await Promise.all([
        supabase.rpc("leaderboard_monthly", { _city, _month: null }),
        userId ? supabase.rpc("my_month_summary") : Promise.resolve({ data: null }),
      ]);
      const list = (data as MonthRow[]) || [];
      setMonthRows(list);
      const m = (mine as any)?.data?.[0];
      // Scoped rank: position within the currently visible (scoped) leaderboard
      const scopedIdx = userId ? list.findIndex((r) => r.user_id === userId) : -1;
      const scopedRank = scopedIdx >= 0 ? scopedIdx + 1 : 0;
      const mineRow = scopedIdx >= 0 ? list[scopedIdx] : null;
      if (m || mineRow) {
        setMe({
          total_cans: Number(mineRow?.total_cans ?? m?.total_cans ?? 0),
          total_calories: Number(mineRow?.total_calories ?? m?.total_calories ?? 0),
          active_days: Number(mineRow?.active_days ?? m?.active_days ?? 0),
          rank: scopedRank,
        });
      } else setMe(null);
    } else {
      const { data } = await supabase.rpc("leaderboard_by_city", { _city });
      const list = (data as Row[]) || [];
      setRows(list);
      if (userId) {
        const idx = list.findIndex((r) => r.user_id === userId);
        const row = idx >= 0 ? list[idx] : null;
        setMe(row
          ? { total_cans: Number(row.total_cans || 0), total_calories: 0, active_days: Number(row.streak_days || 0), rank: idx + 1 }
          : null);
      } else setMe(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    setLoading(true);
    load();
    const ch = supabase
      .channel(`lb-${tab}-${scope}-${city}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "cans" }, () => {
        setPulse(true);
        setTimeout(() => setPulse(false), 600);
        load();
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, tab, scope, userId]);

  const monthLabel = new Date().toLocaleString(undefined, { month: "long", year: "numeric" });
  const scopeLabel = scope === "global" ? "Global" : (city === "ALL" ? "Your region" : city);

  // ── Monthly crate eligibility ──
  // Rules (this month, current scope):
  //   1. Logged on at least MIN_ACTIVE_DAYS distinct days
  //   2. Logged at least MIN_CANS cans
  //   3. Ranked in top TOP_N of the visible leaderboard
  const MIN_ACTIVE_DAYS = 10;
  const MIN_CANS = 20;
  const TOP_N = 10;
  const monthLeader = monthRows[0];
  const myMonth = me && tab === "month" ? me : null;
  const meetsDays = (myMonth?.active_days ?? 0) >= MIN_ACTIVE_DAYS;
  const meetsCans = (myMonth?.total_cans ?? 0) >= MIN_CANS;
  const meetsRank = !!myMonth && myMonth.rank > 0 && myMonth.rank <= TOP_N;
  const eligible = meetsDays && meetsCans && meetsRank;
  const cansToLeader = monthLeader && myMonth ? Math.max(0, monthLeader.total_cans - myMonth.total_cans + 1) : null;
  const leaderProgress = monthLeader && monthLeader.total_cans > 0 && myMonth
    ? Math.min(100, Math.round((myMonth.total_cans / monthLeader.total_cans) * 100))
    : 0;

  return (
    <PageShell>
      <h1 className="display text-5xl mb-2 flex items-center gap-3">
        LEADERBOARD.
        <span className={`h-2.5 w-2.5 rounded-full ${pulse ? "bg-primary animate-ping" : "bg-primary/30"}`} aria-hidden />
      </h1>
      <p className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60 mb-6">
        Real ranks. Real cans. {scopeLabel} · {tab === "month" ? `${monthLabel}.` : "All-time."} Updated live.
      </p>

      <div className="flex gap-1 mb-4">
        <button
          onClick={() => setTab("month")}
          className={`mono text-[10px] uppercase tracking-[0.3em] px-3 py-2 border-2 transition flex items-center gap-1.5 ${
            tab === "month" ? "border-primary bg-primary text-primary-foreground" : "border-ink/20 hover:border-ink"
          }`}
        >
          <Calendar className="h-3 w-3" /> This month
        </button>
        <button
          onClick={() => setTab("all")}
          className={`mono text-[10px] uppercase tracking-[0.3em] px-3 py-2 border-2 transition flex items-center gap-1.5 ${
            tab === "all" ? "border-primary bg-primary text-primary-foreground" : "border-ink/20 hover:border-ink"
          }`}
        >
          <Globe2 className="h-3 w-3" /> All-time
        </button>
      </div>

      {/* Global vs Region scope */}
      <div className="flex gap-1 mb-4" role="tablist" aria-label="Leaderboard scope">
        <button
          role="tab"
          aria-selected={scope === "global"}
          onClick={() => { setScope("global"); }}
          className={`mono text-[10px] uppercase tracking-[0.3em] px-3 py-2 border-2 transition flex items-center gap-1.5 ${
            scope === "global" ? "border-primary bg-primary text-primary-foreground" : "border-ink/20 hover:border-ink"
          }`}
        >
          <Globe2 className="h-3 w-3" /> Global
        </button>
        <button
          role="tab"
          aria-selected={scope === "region"}
          onClick={() => {
            setScope("region");
            if (city === "ALL" && myCity) setCity(myCity);
          }}
          className={`mono text-[10px] uppercase tracking-[0.3em] px-3 py-2 border-2 transition flex items-center gap-1.5 ${
            scope === "region" ? "border-primary bg-primary text-primary-foreground" : "border-ink/20 hover:border-ink"
          }`}
        >
          <MapPin className="h-3 w-3" /> Region{scope === "region" && city !== "ALL" ? ` · ${city}` : ""}
        </button>
      </div>

      {me && (
        <div className="border-2 border-ink p-4 mb-6 grid grid-cols-2 sm:grid-cols-4 gap-4 bg-ink text-background">
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.3em] text-background/60">
              Your rank · {scopeLabel}
            </div>
            <div className="display text-3xl">{me.rank > 0 ? `#${me.rank}` : "—"}</div>
          </div>
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.3em] text-background/60">Cans</div>
            <div className="display text-3xl text-primary">{me.total_cans}</div>
          </div>
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.3em] text-background/60">
              {tab === "month" ? "Kcal" : "Streak"}
            </div>
            <div className="display text-3xl flex items-center gap-1">
              {tab === "month"
                ? (<><Zap className="h-5 w-5 text-primary" />{me.total_calories}</>)
                : (<><Flame className="h-5 w-5 text-primary" />{me.active_days}</>)}
            </div>
          </div>
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.3em] text-background/60">Active days</div>
            <div className="display text-3xl">{me.active_days}</div>
          </div>
        </div>
      )}

      {/* Monthly crate eligibility — only meaningful for the monthly view */}
      {tab === "month" && userId && (
        <div className={`border-2 p-4 mb-6 ${eligible ? "border-primary bg-primary/5" : "border-ink/30"}`}>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className={`h-10 w-10 flex items-center justify-center border-2 ${eligible ? "border-primary bg-primary text-primary-foreground" : "border-ink/30 text-ink/50"}`}>
                {eligible ? <Gift className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
              </div>
              <div>
                <div className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60">
                  {scopeLabel} crate · {monthLabel}
                </div>
                <div className="display text-xl">
                  {eligible ? "You're eligible." : "Not eligible yet."}
                </div>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1 min-w-[180px]">
              <div className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60">
                Progress to #1
              </div>
              <div className="display text-xl">{leaderProgress}%</div>
              {monthLeader && myMonth && (
                <div className="mono text-[10px] uppercase tracking-[0.2em] text-ink/50">
                  {cansToLeader && cansToLeader > 0
                    ? `${cansToLeader} cans behind @${monthLeader.handle ?? "leader"}`
                    : "You hold the top spot."}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 h-2 w-full bg-ink/10 border border-ink/20" role="progressbar"
               aria-valuemin={0} aria-valuemax={100} aria-valuenow={leaderProgress}>
            <div className="h-full bg-primary transition-all duration-500" style={{ width: `${leaderProgress}%` }} />
          </div>

          <ul className="mt-4 grid sm:grid-cols-3 gap-2">
            {[
              { ok: meetsCans, label: `Log ${MIN_CANS} cans`, value: `${myMonth?.total_cans ?? 0}/${MIN_CANS}` },
              { ok: meetsDays, label: `${MIN_ACTIVE_DAYS} active days`, value: `${myMonth?.active_days ?? 0}/${MIN_ACTIVE_DAYS}` },
              { ok: meetsRank, label: `Top ${TOP_N} this month`, value: myMonth?.rank ? `#${myMonth.rank}` : "—" },
            ].map((req) => (
              <li key={req.label}
                  className={`flex items-center justify-between gap-2 px-3 py-2 border ${req.ok ? "border-primary text-ink" : "border-ink/20 text-ink/60"}`}>
                <span className="flex items-center gap-2 mono text-[10px] uppercase tracking-[0.2em]">
                  {req.ok ? <Check className="h-3 w-3 text-primary" /> : <Lock className="h-3 w-3" />}
                  {req.label}
                </span>
                <span className="mono text-[11px]">{req.value}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {scope === "region" && (
        <div className="flex gap-1 mb-6 overflow-x-auto pb-1" role="tablist" aria-label="Region filter">
          {CITIES.map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={city === c}
              onClick={() => setCity(c)}
              className={`mono text-[10px] uppercase tracking-[0.3em] px-3 py-2 border-2 whitespace-nowrap transition ${
                city === c ? "border-primary bg-primary text-primary-foreground" : "border-ink/20 hover:border-ink"
              }`}
            >
              {c}{c !== "ALL" && c === myCity ? " ★" : ""}
            </button>
          ))}
        </div>
      )}

      {tab === "month" ? (
        <div className="border-2 border-ink">
          <div className="grid grid-cols-[40px_1fr_60px_60px_60px] gap-3 px-4 py-2 bg-ink text-background mono text-[10px] uppercase tracking-[0.3em]">
            <div>#</div><div>Drinker</div>
            <div className="text-right">Cans</div>
            <div className="text-right">Kcal</div>
            <div className="text-right">Days</div>
          </div>
          {loading && <div className="p-6 text-center mono text-[10px] uppercase tracking-[0.3em] text-ink/50">Loading…</div>}
          {!loading && monthRows.length === 0 && (
            <div className="p-6 text-center mono text-[10px] uppercase tracking-[0.3em] text-ink/50">
              No sips logged this month for {city}.
            </div>
          )}
          {monthRows.map((r, i) => {
            const mine = userId === r.user_id;
            return (
              <Link
                key={r.user_id}
                to={`/u/${r.handle ?? ""}`}
                className={`grid grid-cols-[40px_1fr_60px_60px_60px] gap-3 px-4 py-3 border-t border-ink/10 hover:bg-ink hover:text-background transition group ${mine ? "bg-primary/5" : ""}`}
              >
                <div className="display text-xl flex items-center gap-1">
                  {i === 0 ? <Crown className="h-4 w-4 text-primary" /> : i + 1}
                </div>
                <div className="flex items-center gap-3 min-w-0">
                  {r.avatar_url ? (
                    <img src={r.avatar_url} alt="" className="h-9 w-9 object-cover border border-ink/20" />
                  ) : (
                    <div className="h-9 w-9 bg-primary text-primary-foreground flex items-center justify-center display">
                      {(r.display_name || r.handle || "?")[0]?.toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="display text-base truncate">{r.display_name || r.handle || "anon"}{mine && <span className="ml-2 mono text-[10px] text-primary">YOU</span>}</div>
                    <div className="mono text-[10px] uppercase tracking-[0.2em] text-ink/50 group-hover:text-background/60 truncate">
                      @{r.handle} {r.city ? `· ${r.city}` : ""}
                    </div>
                  </div>
                </div>
                <div className="text-right display text-xl">{r.total_cans}</div>
                <div className="text-right display text-xl">{r.total_calories}</div>
                <div className="text-right display text-xl">{r.active_days}</div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="border-2 border-ink">
          <div className="grid grid-cols-[40px_1fr_60px_60px] gap-3 px-4 py-2 bg-ink text-background mono text-[10px] uppercase tracking-[0.3em]">
            <div>#</div><div>Drinker</div>
            <div className="text-right">Cans</div>
            <div className="text-right">Streak</div>
          </div>
          {loading && <div className="p-6 text-center mono text-[10px] uppercase tracking-[0.3em] text-ink/50">Loading…</div>}
          {!loading && rows.length === 0 && (
            <div className="p-6 text-center mono text-[10px] uppercase tracking-[0.3em] text-ink/50">No rankings yet for {city}</div>
          )}
          {rows.map((r, i) => {
            const mine = userId === r.user_id;
            return (
              <Link
                key={r.user_id}
                to={`/u/${r.handle ?? ""}`}
                className={`grid grid-cols-[40px_1fr_60px_60px] gap-3 px-4 py-3 border-t border-ink/10 hover:bg-ink hover:text-background transition group ${mine ? "bg-primary/5" : ""}`}
              >
                <div className="display text-xl flex items-center gap-1">
                  {i === 0 ? <Crown className="h-4 w-4 text-primary" /> : i + 1}
                </div>
                <div className="flex items-center gap-3 min-w-0">
                  {r.avatar_url ? (
                    <img src={r.avatar_url} alt="" className="h-9 w-9 object-cover border border-ink/20" />
                  ) : (
                    <div className="h-9 w-9 bg-primary text-primary-foreground flex items-center justify-center display">
                      {(r.display_name || r.handle || "?")[0]?.toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="display text-base truncate">{r.display_name || r.handle || "anon"}{mine && <span className="ml-2 mono text-[10px] text-primary">YOU</span>}</div>
                    <div className="mono text-[10px] uppercase tracking-[0.2em] text-ink/50 group-hover:text-background/60 truncate">
                      @{r.handle} {r.city ? `· ${r.city}` : ""}
                    </div>
                  </div>
                </div>
                <div className="text-right display text-xl">{r.total_cans}</div>
                <div className="text-right display text-xl flex items-center justify-end gap-1">
                  <Flame className="h-3 w-3 text-primary" /> {r.streak_days}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </PageShell>
  );
};

export default Leaderboard;