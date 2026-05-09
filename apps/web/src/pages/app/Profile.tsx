import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PageShell } from "@/components/app/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { useDeviceIdentity } from "@/hooks/useDeviceIdentity";
import { Button } from "@/components/ui/button";
import { Flame, MapPin, UserPlus, UserMinus } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

type Profile = { user_id: string; handle: string | null; display_name: string | null; bio: string | null; city: string | null; avatar_url: string | null };
type Can = { id: string; count: number; source: string; logged_at: string };

const Profile = () => {
  const { handle } = useParams<{ handle: string }>();
  const { userId } = useDeviceIdentity();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [cans, setCans] = useState<Can[]>([]);
  const [total, setTotal] = useState(0);
  const [streak, setStreak] = useState(0);
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [iFollow, setIFollow] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!handle) return;
    setLoading(true);
    (async () => {
      const { data: p } = await (supabase as any).rpc("get_member_profile", { p_handle: handle });
      if (!p) { setProfile(null); setLoading(false); return; }
      setProfile(p as unknown as Profile);

      const [{ data: cs }, { data: lb }, { count: fc }, { count: fg }] = await Promise.all([
        supabase.from("cans").select("id,count,source,logged_at").eq("user_id", (p as any).user_id).order("logged_at", { ascending: false }).limit(20),
        supabase.rpc("leaderboard_by_city", { _city: null }),
        (supabase as any).from("follows").select("*", { count: "exact", head: true }).eq("followee_id", (p as any).user_id),
        (supabase as any).from("follows").select("*", { count: "exact", head: true }).eq("follower_id", (p as any).user_id),
      ]);
      setCans((cs as Can[]) || []);
      setFollowers(fc || 0);
      setFollowing(fg || 0);
      const me = (lb as any[] | null)?.find((r) => r.user_id === (p as any).user_id);
      setTotal(Number(me?.total_cans || 0));
      setStreak(Number(me?.streak_days || 0));

      if (userId) {
        const { data: f } = await (supabase as any).from("follows").select("id").eq("follower_id", userId).eq("followee_id", (p as any).user_id).maybeSingle();
        setIFollow(!!f);
      }
      setLoading(false);
    })();
  }, [handle, userId]);

  const toggleFollow = async () => {
    if (!userId || !profile) { toast("Identity not ready."); return; }
    if (iFollow) {
      await supabase.from("follows").delete().eq("follower_id", userId).eq("followee_id", profile.user_id);
      setIFollow(false); setFollowers((n) => Math.max(0, n - 1));
    } else {
      const { error } = await supabase.from("follows").insert({ follower_id: userId, followee_id: profile.user_id });
      if (error) return toast.error(error.message);
      setIFollow(true); setFollowers((n) => n + 1);
    }
  };

  if (loading) return <PageShell><p className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60">Loading…</p></PageShell>;
  if (!profile) return <PageShell><h1 className="display text-4xl">No such drinker.</h1></PageShell>;

  const isMe = userId === profile.user_id;

  return (
    <PageShell>
      <div className="border-2 border-ink p-6 flex flex-col sm:flex-row gap-6 items-start">
        {profile.avatar_url ? (
          <img src={profile.avatar_url} alt="" className="h-24 w-24 object-cover border-2 border-ink" />
        ) : (
          <div className="h-24 w-24 bg-primary text-primary-foreground flex items-center justify-center display text-4xl">
            {(profile.display_name || profile.handle || "?")[0]?.toUpperCase()}
          </div>
        )}
        <div className="flex-1">
          <h1 className="display text-4xl">{profile.display_name || profile.handle}</h1>
          <p className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60 mt-1">
            @{profile.handle} {profile.city && (<><MapPin className="inline h-3 w-3 mx-1" />{profile.city}</>)}
          </p>
          {profile.bio && <p className="mt-3 text-sm">{profile.bio}</p>}
          <div className="flex gap-6 mt-4">
            <div><div className="display text-2xl text-primary">{total}</div><div className="mono text-[10px] uppercase tracking-[0.2em] text-ink/60">cans</div></div>
            <div><div className="display text-2xl flex items-center gap-1"><Flame className="h-4 w-4 text-primary" />{streak}</div><div className="mono text-[10px] uppercase tracking-[0.2em] text-ink/60">streak</div></div>
            <div><div className="display text-2xl">{followers}</div><div className="mono text-[10px] uppercase tracking-[0.2em] text-ink/60">followers</div></div>
            <div><div className="display text-2xl">{following}</div><div className="mono text-[10px] uppercase tracking-[0.2em] text-ink/60">following</div></div>
          </div>
        </div>
        {isMe ? (
          <Link to="/settings" className="mono text-[10px] uppercase tracking-[0.3em] border-2 border-ink px-4 py-2 hover:bg-ink hover:text-background transition">Edit profile</Link>
        ) : (
          <Button onClick={toggleFollow} className={`rounded-none uppercase font-bold tracking-wider ${iFollow ? "bg-ink text-background hover:bg-primary" : "bg-primary"}`}>
            {iFollow ? <><UserMinus className="h-4 w-4 mr-1.5" />Following</> : <><UserPlus className="h-4 w-4 mr-1.5" />Follow</>}
          </Button>
        )}
      </div>

      <h2 className="display text-3xl mt-10 mb-4">Recent sips.</h2>
      <div className="space-y-2">
        {cans.length === 0 && <p className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60">No logs yet.</p>}
        {cans.map((c) => (
          <div key={c.id} className="border border-ink/20 px-4 py-3 flex items-center gap-3">
            <span className="display text-2xl text-primary w-10">{c.count}</span>
            <span className="mono text-[10px] uppercase tracking-[0.2em] text-ink/60 flex-1">{c.source}</span>
            <span className="mono text-[10px] uppercase tracking-[0.2em] text-ink/40">
              {(() => { try { return formatDistanceToNow(new Date(c.logged_at), { addSuffix: true }); } catch { return ""; } })()}
            </span>
          </div>
        ))}
      </div>
    </PageShell>
  );
};

export default Profile;