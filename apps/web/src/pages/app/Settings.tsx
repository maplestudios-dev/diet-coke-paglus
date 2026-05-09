import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PageShell } from "@/components/app/PageShell";
import { supabase } from "@/integrations/supabase/client";
import { useDeviceIdentity } from "@/hooks/useDeviceIdentity";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Loader2, Check, AlertCircle } from "lucide-react";

const CITIES = ["", "Mumbai", "Delhi", "NCR", "Bengaluru", "Hyderabad", "Chennai", "Pune"];

const Settings = () => {
  const { userId, loading: authLoading, updateHandle } = useDeviceIdentity();
  const navigate = useNavigate();
  const [handle, setHandle] = useState("");
  const [initialHandle, setInitialHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [city, setCity] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [handleError, setHandleError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !userId) navigate("/");
  }, [authLoading, userId, navigate]);

  useEffect(() => {
    if (!userId) return;
    (supabase as any).from("device_identities").select("*").eq("user_id", userId).maybeSingle().then(({ data }: any) => {
      if (!data) return;
      setHandle(data.username || "");
      setInitialHandle(data.username || "");
      setDisplayName(data.display_name || data.username || "");
      setCity(data.city || "");
      setBio(data.bio || "");
      setAvatarUrl(data.avatar_url);
    });
  }, [userId]);

  const save = async () => {
    if (!userId) return;
    const h = handle.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
    
    if (h.length < 3) {
      setHandleError("Handle must be at least 3 characters.");
      return;
    }

    setSaving(true);
    setHandleError(null);

    try {
      // 1. Update handle if it changed
      if (h !== initialHandle) {
        const res = await updateHandle(h);
        if (!res.success) {
          setHandleError(res.error || "Failed to update handle.");
          setSaving(false);
          return;
        }
      }

      // 2. Update other profile fields
      const { error } = await (supabase as any)
        .from("device_identities")
        .update({ 
          city: city || null, 
          bio: bio.trim() || null,
          display_name: displayName.trim() || null
        })
        .eq("user_id", userId);


      if (error) throw error;

      toast.success("Profile updated.");
      setInitialHandle(h);
      navigate(`/u/${h}`);
    } catch (err: any) {
      toast.error(err.message || "An error occurred.");
    } finally {
      setSaving(false);
    }
  };

  const onAvatar = async (file: File) => {
    if (!userId) return;
    if (file.size > 4 * 1024 * 1024) return toast.error("Max 4MB.");
    const ext = file.name.split(".").pop() || "jpg";
    const path = `avatars/${userId}.${ext}`;
    const { error } = await supabase.storage.from("can-scans").upload(path, file, {
      contentType: file.type, upsert: true,
    });
    if (error) return toast.error(error.message);
    const { data: signed } = await supabase.storage.from("can-scans").createSignedUrl(path, 60 * 60 * 24 * 365);
    if (signed?.signedUrl) {
      await (supabase as any).from("device_identities").update({ avatar_url: signed.signedUrl }).eq("user_id", userId);
      setAvatarUrl(signed.signedUrl);
      toast.success("Avatar updated.");
    }
  };

  return (
    <PageShell>
      <div className="max-w-2xl mx-auto py-8">
        <h1 className="display text-5xl mb-2 tracking-tighter">SETTINGS<span className="text-primary">.</span></h1>
        <p className="mono text-[10px] uppercase tracking-[0.3em] text-ink/40 mb-12">Modify your digital signature.</p>

        <div className="space-y-12">
          {/* Avatar Section */}
          <section className="flex flex-col sm:flex-row items-center gap-8 p-6 border-2 border-ink bg-ink/[0.02]">
            <div className="relative group">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="h-32 w-32 object-cover border-2 border-ink grayscale hover:grayscale-0 transition-all duration-500" />
              ) : (
                <div className="h-32 w-32 bg-primary/10 border-2 border-primary/20 text-primary flex items-center justify-center display text-5xl">
                  {(handle || "?")[0]?.toUpperCase()}
                </div>
              )}
              <div className="absolute inset-0 bg-ink/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer">
                 <span className="mono text-[10px] text-background uppercase tracking-widest">Change</span>
              </div>
              <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => e.target.files?.[0] && onAvatar(e.target.files[0])} />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <h3 className="display text-xl mb-1 uppercase">Avatar</h3>
              <p className="mono text-[10px] text-ink/40 uppercase tracking-widest leading-relaxed">
                Your visual mark in the Syndicate.<br />Max 4MB · Square recommended.
              </p>
            </div>
          </section>

          {/* Identity Forge Section (Handle) */}
          <section>
            <div className="flex justify-between items-end mb-4">
              <label className="mono text-[11px] uppercase tracking-[0.3em] text-primary font-bold">Identity Handle</label>
              <span className="mono text-[9px] uppercase tracking-[0.2em] text-ink/30">Changeable · Unique</span>
            </div>
            
            <div className="relative group">
              <div className="absolute -inset-1 bg-primary/10 blur opacity-25 group-focus-within:opacity-50 transition duration-500" />
              <div className={`relative bg-background border-2 transition-colors duration-300 p-1 ${handleError ? "border-red-500" : "border-ink focus-within:border-primary"}`}>
                <div className="eyebrow mb-6 text-ink/50 p-4 pb-0">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary mr-2" />
                  IDENTITY FORGE · CAN GANG
                </div>
                <div className="flex items-center px-4">
                  <span className="display text-2xl text-ink/20 mr-2">@</span>
                  <input 
                    type="text"
                    value={handle}
                    spellCheck={false}
                    onChange={(e) => {
                      setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
                      setHandleError(null);
                    }}
                    className="w-full bg-transparent border-none py-4 display text-3xl text-ink focus:outline-none placeholder:text-ink/10"
                    placeholder="CHOOSE_MARK"
                  />
                  {handle !== initialHandle && !handleError && handle.length >= 3 && (
                    <div className="animate-in fade-in zoom-in duration-300">
                      <Check className="h-5 w-5 text-green-500" />
                    </div>
                  )}
                  {handleError && (
                    <div className="animate-in fade-in zoom-in duration-300">
                      <AlertCircle className="h-5 w-5 text-red-500" />
                    </div>
                  )}
                </div>
              </div>
            </div>
            {handleError && (
              <p className="mt-2 mono text-[10px] text-red-500 uppercase tracking-widest flex items-center gap-1.5">
                <AlertCircle className="h-3 w-3" /> {handleError}
              </p>
            )}
            <p className="mt-4 mono text-[10px] text-ink/30 uppercase tracking-widest leading-relaxed">
              Updating your handle will change your profile URL. <br />
              All your logged cans and ranking will remain tied to your device.
            </p>
          </section>

          {/* Details Section */}
          <section className="grid sm:grid-cols-2 gap-8">
            <div className="space-y-6">
              <div>
                <label className="mono text-[11px] uppercase tracking-[0.3em] text-ink/60 block mb-2">City / Chapter</label>
                <select 
                  value={city} 
                  onChange={(e) => setCity(e.target.value)} 
                  className="w-full h-12 px-4 border-2 border-ink bg-background mono text-sm focus:border-primary focus:outline-none transition-colors appearance-none"
                  style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem center', backgroundSize: '1em' }}
                >
                  {CITIES.map((c) => <option key={c} value={c}>{c || "— SELECT CHAPTER —"}</option>)}
                </select>
              </div>
              
              <div>
                <label className="mono text-[11px] uppercase tracking-[0.3em] text-ink/60 block mb-2">Display Name</label>
                <Input 
                  value={displayName} 
                  onChange={(e) => setDisplayName(e.target.value)} 
                  className="h-12 rounded-none border-2 border-ink focus:border-primary focus-visible:ring-0" 
                />
              </div>
            </div>

            <div>
              <label className="mono text-[11px] uppercase tracking-[0.3em] text-ink/60 block mb-2">Bio / Status</label>
              <Textarea 
                value={bio} 
                onChange={(e) => setBio(e.target.value)} 
                maxLength={200} 
                rows={5} 
                placeholder="What defines your sip?"
                className="rounded-none border-2 border-ink focus:border-primary focus-visible:ring-0 resize-none" 
              />
              <div className="mt-2 text-right mono text-[9px] text-ink/20 uppercase tracking-widest">
                {bio.length}/200
              </div>
            </div>
          </section>

          <Button 
            onClick={save} 
            disabled={saving} 
            className="w-full h-16 rounded-none bg-primary hover:bg-primary/90 text-white display text-xl uppercase tracking-widest transition-all hover:translate-x-[2px] hover:translate-y-[2px] shadow-[4px_4px_0_#000] active:shadow-none active:translate-x-[4px] active:translate-y-[4px]"
          >
            {saving ? (
              <span className="flex items-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin" />
                Synchronizing...
              </span>
            ) : (
              "Update Identity"
            )}
          </Button>

          <div className="pt-8 border-t border-ink/5 flex flex-col items-center gap-4">
             <p className="mono text-[9px] text-ink/20 uppercase tracking-[0.3em]">Can Gang v1.0.5 · Secured Device ID: {userId?.slice(0,8)}...</p>
          </div>
        </div>
      </div>
    </PageShell>
  );
};

export default Settings;