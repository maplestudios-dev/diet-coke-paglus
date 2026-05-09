import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/hooks/useAuth";
import { ArrowLeft, ArrowRight } from "lucide-react";

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
    <path fill="#4285F4" d="M22.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.75h3.57c2.08-1.92 3.22-4.74 3.22-8.3z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.75c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.12A6.6 6.6 0 0 1 5.5 12c0-.74.13-1.45.34-2.12V7.04H2.18A11 11 0 0 0 1 12c0 1.78.43 3.46 1.18 4.96l3.66-2.84z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.07.56 4.21 1.64l3.16-3.16C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.04l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/>
  </svg>
);

export default function AuthPage() {
  const [params] = useSearchParams();
  const mode = (params.get("mode") as "signin" | "signup") ?? "signin";
  const next = params.get("next") || "/";
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [tab, setTab] = useState<"signin" | "signup">(mode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authLoading && user) navigate(next, { replace: true });
  }, [authLoading, user, navigate, next]);

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (tab === "signup") {
        const { error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { emailRedirectTo: `${window.location.origin}${next}` },
        });
        if (error) {
          toast.error(error.message);
          return;
        }
        toast.success("Welcome to Can Gang.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (error) {
          toast.error(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
          return;
        }
        toast.success("Signed in.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    if (busy) return;
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}${next}`,
    });
    if (result.error) {
      setBusy(false);
      toast.error("Google sign-in failed.");
      return;
    }
    if (result.redirected) return;
    setBusy(false);
  };

  return (
    <main className="min-h-screen bg-ink text-background flex flex-col">
      <header className="container py-6">
        <Link to="/" className="inline-flex items-center gap-2 text-background/60 hover:text-background mono text-[11px] uppercase tracking-[0.3em] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-ink">
          <ArrowLeft className="h-3 w-3" /> Back
        </Link>
      </header>
      <div className="flex-1 container flex items-center justify-center py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <div className="display text-5xl">FIZZ CLUB.</div>
            <p className="handwritten text-2xl text-primary mt-2">they sip. we rank.</p>
          </div>

          <div className="border-2 border-background/15 bg-ink p-6">
            <div className="grid grid-cols-2 mb-6 border border-background/15">
              <button
                type="button"
                onClick={() => setTab("signin")}
                className={`h-10 mono text-[10px] uppercase tracking-[0.3em] transition ${tab === "signin" ? "bg-primary text-primary-foreground" : "text-background/60 hover:text-background"}`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => setTab("signup")}
                className={`h-10 mono text-[10px] uppercase tracking-[0.3em] transition ${tab === "signup" ? "bg-primary text-primary-foreground" : "text-background/60 hover:text-background"}`}
              >
                Sign up
              </button>
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy}
              className="w-full flex items-center justify-center gap-3 border-2 border-background bg-background text-ink h-12 uppercase font-bold text-xs tracking-[0.2em] hover:bg-primary hover:text-primary-foreground hover:border-primary transition disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              <GoogleIcon /> Continue with Google
            </button>

            <div className="flex items-center gap-3 my-5 text-background/40 mono text-[10px] uppercase tracking-[0.3em]">
              <div className="flex-1 h-px bg-background/15" /> or email <div className="flex-1 h-px bg-background/15" />
            </div>

            <form onSubmit={handleEmail} className="space-y-4">
              <div>
                <label className="text-[10px] uppercase tracking-[0.3em] text-background/60 mono">Email</label>
                <Input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@somewhere.in"
                  autoComplete="email"
                  className="mt-2 rounded-none border-background/20 bg-background/5 text-background h-12 mono focus-visible:ring-primary"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-[0.3em] text-background/60 mono">Password</label>
                <Input
                  required
                  type="password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={tab === "signup" ? "new-password" : "current-password"}
                  className="mt-2 rounded-none border-background/20 bg-background/5 text-background h-12 mono focus-visible:ring-primary"
                />
                {tab === "signup" && (
                  <p className="mt-2 mono text-[10px] uppercase tracking-[0.2em] text-background/40">Min. 8 characters</p>
                )}
              </div>
              <Button
                type="submit"
                disabled={busy}
                className="w-full rounded-none bg-primary uppercase font-bold h-12 shadow-pop-red hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition disabled:opacity-50"
              >
                {busy ? "…" : tab === "signup" ? <>Create account <ArrowRight className="ml-2 h-4 w-4" /></> : <>Sign in <ArrowRight className="ml-2 h-4 w-4" /></>}
              </Button>
            </form>
          </div>

          <p className="mt-6 text-center mono text-[10px] uppercase tracking-[0.3em] text-background/40">
            By continuing you accept the rules of the rank.
          </p>
        </div>
      </div>
    </main>
  );
}