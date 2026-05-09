import type { ReactNode } from "react";
import { AppNav } from "./AppNav";
import { FloatingCan } from "./FloatingCan";

export const PageShell = ({ children }: { children: ReactNode }) => (
  <div className="min-h-screen bg-background text-ink relative overflow-hidden">
    {/* Global subtle floating cans in background - very low opacity for texture */}
    <div className="fixed -bottom-20 -left-20 w-80 h-80 opacity-[0.04] pointer-events-none z-0">
      <FloatingCan />
    </div>
    <div className="fixed -top-20 -right-20 w-80 h-80 opacity-[0.04] pointer-events-none z-0 rotate-180">
      <FloatingCan />
    </div>

    <div className="relative z-10">
      <AppNav />
      <main className="mx-auto max-w-5xl px-5 py-8">{children}</main>
      <footer className="mt-16 border-t border-ink/10 py-12 mono text-[10px] uppercase tracking-[0.3em] text-ink/30 text-center">
        Can Gang · I sip. Therefore I rank.
      </footer>
    </div>
  </div>
);