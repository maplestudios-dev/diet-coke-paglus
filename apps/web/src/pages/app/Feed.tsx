import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PageShell } from "@/components/app/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { useDeviceIdentity } from "@/hooks/useDeviceIdentity";
import { Heart, ScanLine, Camera, Hand } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

type FeedRow = {
  can_id: string;
  user_id: string;
  display_name: string | null;
  handle: string | null;
  city: string | null;
  avatar_url: string | null;
  count: number;
  source: "manual" | "scan" | "ai_count" | "barcode";
  image_path: string | null;
  logged_at: string;
  kudos_count: number;
};

const sourceIcon = (s: FeedRow["source"]) => {
  if (s === "barcode") return <ScanLine className="h-3 w-3" />;
  if (s === "ai_count" || s === "scan") return <Camera className="h-3 w-3" />;
  return <Hand className="h-3 w-3" />;
};

const Feed = () => {
  const { userId } = useDeviceIdentity();
  const [rows, setRows] = useState<FeedRow[]>([]);
  const [myKudos, setMyKudos] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const { data } = await supabase.rpc("activity_feed", { _limit: 50 });
    setRows((data as FeedRow[]) || []);
    setLoading(false);
    if (userId && data) {
      const ids = (data as FeedRow[]).map((r) => r.can_id);
      const { data: ks } = await supabase
        .from("kudos")
        .select("can_id")
        .eq("user_id", userId)
        .in("can_id", ids);
      setMyKudos(new Set((ks || []).map((k: any) => k.can_id)));
    }
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "cans" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "kudos" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const toggleKudos = async (canId: string) => {
    if (!userId) {
      toast("Identity not ready. Give it a second.");
      return;
    }
    if (myKudos.has(canId)) {
      await supabase.from("kudos").delete().eq("can_id", canId).eq("user_id", userId);
      setMyKudos((s) => { const n = new Set(s); n.delete(canId); return n; });
      setRows((r) => r.map((x) => x.can_id === canId ? { ...x, kudos_count: Math.max(0, x.kudos_count - 1) } : x));
    } else {
      const { error } = await supabase.from("kudos").insert({ can_id: canId, user_id: userId });
      if (error) { toast.error(error.message); return; }
      setMyKudos((s) => new Set(s).add(canId));
      setRows((r) => r.map((x) => x.can_id === canId ? { ...x, kudos_count: x.kudos_count + 1 } : x));
    }
  };

  return (
    <PageShell>
      <h1 className="display text-5xl mb-2">FEED.</h1>
      <p className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60 mb-8">
        Live sips from the club. {loading ? "Loading…" : `${rows.length} recent.`}
      </p>

      <div className="space-y-3">
        {rows.length === 0 && !loading && (
          <div className="border-2 border-ink/20 p-8 text-center">
            <p className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60 mb-3">Nothing logged yet</p>
            <Link to="/scan" className="display text-2xl underline hover:text-primary">Be the first.</Link>
          </div>
        )}
        {rows.map((r) => {
          const ago = (() => { try { return formatDistanceToNow(new Date(r.logged_at), { addSuffix: true }); } catch { return ""; } })();
          const liked = myKudos.has(r.can_id);
          return (
            <article key={r.can_id} className="border-2 border-ink p-4 flex items-center gap-4 bg-background hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[4px_4px_0_0_hsl(var(--ink))] transition">
              <Link to={`/u/${r.handle ?? ""}`} className="flex-shrink-0">
                {r.avatar_url ? (
                  <img src={r.avatar_url} alt="" className="h-12 w-12 object-cover border-2 border-ink" />
                ) : (
                  <div className="h-12 w-12 bg-primary text-primary-foreground flex items-center justify-center display text-xl">
                    {(r.display_name || r.handle || "?")[0]?.toUpperCase()}
                  </div>
                )}
              </Link>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <Link to={`/u/${r.handle ?? ""}`} className="display text-xl truncate hover:text-primary">
                    {r.display_name || r.handle || "anon"}
                  </Link>
                  <span className="mono text-[10px] uppercase tracking-[0.2em] text-ink/50 truncate">
                    @{r.handle} {r.city ? `· ${r.city}` : ""}
                  </span>
                </div>
                <div className="flex items-center gap-3 mt-1">
                  <span className="display text-2xl text-primary">{r.count}</span>
                  <span className="mono text-[10px] uppercase tracking-[0.2em] text-ink/60">
                    can{r.count === 1 ? "" : "s"}
                  </span>
                  <span className="mono text-[10px] uppercase tracking-[0.2em] text-ink/40 flex items-center gap-1">
                    {sourceIcon(r.source)} {r.source}
                  </span>
                  <span className="mono text-[10px] uppercase tracking-[0.2em] text-ink/40 ml-auto">{ago}</span>
                </div>
              </div>
              <button
                onClick={() => toggleKudos(r.can_id)}
                aria-label="Give kudos"
                className={`flex flex-col items-center gap-0.5 px-3 py-2 border-2 transition ${
                  liked ? "bg-primary text-primary-foreground border-primary" : "border-ink/30 hover:border-primary"
                }`}
              >
                <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
                <span className="mono text-[10px]">{r.kudos_count}</span>
              </button>
            </article>
          );
        })}
      </div>
    </PageShell>
  );
};

export default Feed;