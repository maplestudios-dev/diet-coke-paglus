import { useEffect, useRef, useState } from "react";
import { X, Linkedin, Instagram } from "lucide-react";

const LINKS = ["Leaderboard", "Log a Can", "Reward", "Insights", "About"] as const;

export const MenuDrawer = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      setVisible(true);
    } else {
      const t = setTimeout(() => setVisible(false), 400);
      return () => clearTimeout(t);
    }
  }, [open]);

  return (
    <div className={`fixed inset-0 z-[60] ${visible ? "pointer-events-auto" : "pointer-events-none hidden"}`}>
      {/* backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-ink/60 transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"}`}
      />
      {/* panel */}
      <aside
        className={`absolute right-0 top-0 h-full w-full sm:w-[55%] md:w-[40%] bg-ink/95 backdrop-blur-xl border-l-2 border-primary transition-transform duration-500 ease-out ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <button
          onClick={onClose}
          aria-label="Close menu"
          className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full bg-background text-ink hover:bg-primary hover:text-primary-foreground transition z-10"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="flex h-full flex-col justify-center px-8 sm:px-12">
          <nav className="space-y-5">
            {LINKS.map((l) => (
              <a
                key={l}
                href={`#${l.toLowerCase().replace(/\s+/g, "-")}`}
                onClick={onClose}
                className="block display text-3xl sm:text-4xl md:text-5xl text-background hover:text-primary transition"
              >
                {l}
              </a>
            ))}
          </nav>
          <div className="mt-12 sm:mt-16 border-t border-background/20 pt-6 text-background/70">
            <div className="text-xs uppercase tracking-widest mb-3">Follow Can Gang</div>
            <div className="flex gap-4">
              <a href="#" className="flex h-10 w-10 items-center justify-center bg-background/10 hover:bg-primary transition">
                <Linkedin className="h-4 w-4" />
              </a>
              <a href="#" className="flex h-10 w-10 items-center justify-center bg-background/10 hover:bg-primary transition">
                <Instagram className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};