import { useEffect, useState } from "react";
import { Users, ArrowRight, CheckCircle2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import type { User } from "@supabase/supabase-js";

const GOOGLE_SVG = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
    <path fill="#4285F4" d="M22.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.75h3.57c2.08-1.92 3.22-4.74 3.22-8.3z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.75c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.12A6.6 6.6 0 0 1 5.5 12c0-.74.13-1.45.34-2.12V7.04H2.18A11 11 0 0 0 1 12c0 1.78.43 3.46 1.18 4.96l3.66-2.84z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.07.56 4.21 1.64l3.16-3.16C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.04l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/>
  </svg>
);

const APPLE_SVG = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden fill="currentColor">
    <path d="M16.37 12.66c-.02-2.4 1.96-3.55 2.05-3.61-1.12-1.63-2.86-1.86-3.48-1.88-1.48-.15-2.89.87-3.64.87-.76 0-1.92-.85-3.16-.83-1.62.02-3.13.95-3.96 2.4-1.69 2.93-.43 7.27 1.22 9.65.81 1.16 1.77 2.46 3.03 2.41 1.22-.05 1.68-.79 3.16-.79 1.47 0 1.89.79 3.18.76 1.31-.02 2.14-1.18 2.94-2.34.93-1.34 1.31-2.65 1.33-2.72-.03-.01-2.55-.98-2.57-3.92zM13.94 5.6c.66-.81 1.11-1.93.99-3.06-.96.04-2.13.65-2.81 1.45-.61.71-1.15 1.86-1.01 2.96 1.07.08 2.17-.55 2.83-1.35z"/>
  </svg>
);

const TARGET_CITIES = [
  "Mumbai",
  "Delhi",
  "NCR",
  "Bengaluru",
  "Hyderabad",
  "Chennai",
  "Pune",
] as const;

const CAP = 100;

export const Waitlist = () => {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState<string>("Mumbai");
  const [count, setCount] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [oauthLoading, setOauthLoading] = useState<"google" | "apple" | null>(null);

  useEffect(() => {
    // 1. Set up listener FIRST
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u?.email) {
        setEmail((prev) => prev || u.email!);
        setName((prev) => prev || (u.user_metadata?.full_name as string) || (u.user_metadata?.name as string) || "");
      }
    });
    // 2. Then check existing session
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      if (u?.email) {
        setEmail((prev) => prev || u.email!);
        setName((prev) => prev || (u.user_metadata?.full_name as string) || (u.user_metadata?.name as string) || "");
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signInWith = async (provider: "google" | "apple") => {
    setOauthLoading(provider);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin + "/#waitlist",
    });
    if (result.error) {
      setOauthLoading(null);
      toast.error(`Could not sign in with ${provider}.`);
      return;
    }
    if (result.redirected) return; // browser is leaving
    setOauthLoading(null);
    toast.success(`Signed in with ${provider}.`);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setEmail("");
    setName("");
    toast.success("Signed out.");
  };

  const refreshCount = async () => {
    const { data, error } = await supabase.rpc("waitlist_count");
    if (!error && typeof data === "number") setCount(data);
  };

  useEffect(() => {
    refreshCount();
  }, []);

  const spotsLeft = count == null ? null : Math.max(0, CAP - count);
  const full = spotsLeft === 0;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    const { error } = await supabase.from("waitlist").insert({
      email: email.trim().toLowerCase(),
      name: name.trim() || null,
      city,
    });
    setSubmitting(false);

    if (error) {
      if (error.code === "23505") {
        toast.error("You're already on the list.");
      } else if (error.message?.toLowerCase().includes("waitlist is full")) {
        toast.error("Sorry — all 100 spots are gone.");
        await refreshCount();
      } else {
        toast.error(error.message || "Could not join waitlist.");
      }
      return;
    }

    setDone(true);
    toast.success("You're in. We'll be in touch.");
    setEmail("");
    setName("");
    refreshCount();
  };

  return (
    <section id="waitlist" className="bg-background py-24 border-t-2 border-ink">
      <div className="container grid gap-12 md:grid-cols-12">
        <div className="md:col-span-5">
          <div className="inline-flex items-center gap-3 mb-4 border border-ink/20 px-3 py-1.5">
            <Users className="h-3 w-3 text-primary" />
            <span className="mono text-[10px] uppercase tracking-[0.3em] text-ink/70">
              07 — Founding 100
            </span>
          </div>
          <h2 className="display text-5xl md:text-7xl leading-[0.95]">
            <span className="block">Only 100</span>
            <span className="block">seats. <span className="text-primary">Pick yours.</span></span>
          </h2>
          <p className="mt-6 max-w-md text-muted-foreground">
            We're rolling out across <span className="font-bold text-ink">Mumbai, Delhi, NCR, Bengaluru, Hyderabad, Chennai</span> and <span className="font-bold text-ink">Pune</span> first. Founding members get the first crate, the first scanner build, and a permanent ⌘ on their handle.
          </p>

          <div className="mt-10 border-2 border-ink p-6">
            <div className="flex items-baseline justify-between">
              <div className="display text-6xl">
                {count == null ? "—" : count.toString().padStart(2, "0")}
                <span className="text-2xl text-muted-foreground"> / {CAP}</span>
              </div>
              <div className="mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
                {full ? "Closed" : `${spotsLeft} left`}
              </div>
            </div>
            <div className="mt-4 h-1 w-full bg-secondary">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: count == null ? "0%" : `${Math.min(100, (count / CAP) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="md:col-span-7">
          <div className="border-2 border-ink p-8 bg-ink text-background shadow-pop">
            {done ? (
              <div className="flex flex-col items-start gap-4 py-8">
                <CheckCircle2 className="h-10 w-10 text-primary" />
                <div className="display text-4xl">You're in.</div>
                <p className="text-background/70 max-w-md">
                  Spot reserved. We'll email when scanner builds drop in your city — usually within 2 weeks of hitting 100.
                </p>
                <Button
                  onClick={() => setDone(false)}
                  variant="outline"
                  className="mt-4 rounded-none border-2 border-background/40 bg-transparent text-background uppercase font-bold hover:border-background"
                >
                  Add another
                </Button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="space-y-6">
                {/* OAuth */}
                {user ? (
                  <div className="flex items-center justify-between border border-background/15 px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                      <div className="min-w-0">
                        <div className="mono text-[10px] uppercase tracking-[0.3em] text-background/50">Signed in</div>
                        <div className="text-sm truncate">{user.email}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={signOut}
                      className="text-background/60 hover:text-background flex items-center gap-1 text-xs uppercase tracking-widest"
                    >
                      <LogOut className="h-3 w-3" /> Sign out
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => signInWith("google")}
                        disabled={oauthLoading !== null}
                        className="flex items-center justify-center gap-2 border-2 border-background/20 bg-background text-ink h-12 uppercase font-bold text-xs tracking-widest hover:bg-primary hover:text-primary-foreground hover:border-primary transition disabled:opacity-50"
                      >
                        {GOOGLE_SVG} {oauthLoading === "google" ? "…" : "Google"}
                      </button>
                      <button
                        type="button"
                        onClick={() => signInWith("apple")}
                        disabled={oauthLoading !== null}
                        className="flex items-center justify-center gap-2 border-2 border-background bg-background text-ink h-12 uppercase font-bold text-xs tracking-widest hover:bg-primary hover:text-primary-foreground hover:border-primary transition disabled:opacity-50"
                      >
                        {APPLE_SVG} {oauthLoading === "apple" ? "…" : "Apple"}
                      </button>
                    </div>
                    <div className="flex items-center gap-3 text-background/40 mono text-[10px] uppercase tracking-[0.3em]">
                      <div className="flex-1 h-px bg-background/15" />
                      or use email
                      <div className="flex-1 h-px bg-background/15" />
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs uppercase tracking-widest text-background/60">
                    Email
                  </label>
                  <Input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@somewhere.in"
                    readOnly={!!user}
                    className="mt-2 rounded-none border-background/20 bg-background/5 text-background h-14 mono text-base focus-visible:ring-primary"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase tracking-widest text-background/60">
                    Name <span className="text-background/30">(optional)</span>
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav M."
                    className="mt-2 rounded-none border-background/20 bg-background/5 text-background h-14 focus-visible:ring-primary"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase tracking-widest text-background/60">
                    Your city
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {TARGET_CITIES.map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setCity(c)}
                        className={`border px-4 py-2 text-xs uppercase tracking-widest transition ${
                          city === c
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-background/20 text-background/70 hover:border-background/60"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={submitting || full}
                  className="w-full rounded-none bg-primary uppercase font-bold h-14 shadow-pop-red hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition disabled:opacity-50"
                >
                  {full
                    ? "Waitlist full"
                    : submitting
                    ? "Reserving…"
                    : (
                      <>
                        Claim my seat <ArrowRight className="ml-2 h-4 w-4" />
                      </>
                    )}
                </Button>

                <p className="mono text-[10px] uppercase tracking-[0.3em] text-background/40">
                  No spam. We'll email once when your city goes live.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
