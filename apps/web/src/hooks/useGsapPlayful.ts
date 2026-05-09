import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Playful GSAP layer for the homepage.
 *  - Infinite ticker (pauses on hover)
 *  - Leaderboard rows reveal on scroll (staggered)
 *  - Per-row hover micro-interaction (slide + accent bar)
 * All animations are gated behind prefers-reduced-motion via gsap.matchMedia.
 */
export function useGsapPlayful() {
  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // ── Ticker: continuous marquee on the inner track
        const track = document.querySelector<HTMLElement>(".ticker");
        const tickerWrap = track?.parentElement;
        let tickerTween: gsap.core.Tween | null = null;

        if (track) {
          // Disable CSS keyframes so GSAP owns the motion
          track.style.animation = "none";
          gsap.set(track, { xPercent: 0 });
          tickerTween = gsap.to(track, {
            xPercent: -50,
            duration: 40,
            ease: "none",
            repeat: -1,
          });

          const pause = () => tickerTween?.timeScale(0.15);
          const resume = () => tickerTween?.timeScale(1);
          tickerWrap?.addEventListener("mouseenter", pause);
          tickerWrap?.addEventListener("mouseleave", resume);
        }

        // ── Leaderboard rows: scroll-triggered stagger reveal
        const rows = gsap.utils.toArray<HTMLElement>(".lb-row");
        if (rows.length) {
          gsap.from(rows, {
            y: 28,
            opacity: 0,
            duration: 0.55,
            ease: "power2.out",
            stagger: 0.05,
            scrollTrigger: {
              trigger: "#leaderboard",
              start: "top 78%",
              once: true,
            },
          });
        }

        // ── Per-row hover: slide right, reveal red accent bar
        const hoverHandlers: Array<() => void> = [];
        rows.forEach((row) => {
          const accent = row.querySelector<HTMLElement>(".lb-accent");
          const enter = () => {
            gsap.to(row, { x: 6, duration: 0.25, ease: "power2.out" });
            if (accent) gsap.to(accent, { scaleY: 1, duration: 0.3, ease: "power2.out" });
          };
          const leave = () => {
            gsap.to(row, { x: 0, duration: 0.3, ease: "power2.out" });
            if (accent) gsap.to(accent, { scaleY: 0, duration: 0.25, ease: "power2.in" });
          };
          row.addEventListener("mouseenter", enter);
          row.addEventListener("mouseleave", leave);
          hoverHandlers.push(() => {
            row.removeEventListener("mouseenter", enter);
            row.removeEventListener("mouseleave", leave);
          });
        });

        // ── Hero CTA buttons: playful press-pop
        const ctas = gsap.utils.toArray<HTMLElement>(".pop-cta");
        const ctaHandlers: Array<() => void> = [];
        ctas.forEach((btn) => {
          const enter = () => gsap.to(btn, { scale: 1.04, duration: 0.18, ease: "back.out(2)" });
          const leave = () => gsap.to(btn, { scale: 1, duration: 0.2, ease: "power2.out" });
          const down  = () => gsap.to(btn, { scale: 0.96, duration: 0.08 });
          const up    = () => gsap.to(btn, { scale: 1.04, duration: 0.12, ease: "back.out(3)" });
          btn.addEventListener("mouseenter", enter);
          btn.addEventListener("mouseleave", leave);
          btn.addEventListener("mousedown", down);
          btn.addEventListener("mouseup", up);
          ctaHandlers.push(() => {
            btn.removeEventListener("mouseenter", enter);
            btn.removeEventListener("mouseleave", leave);
            btn.removeEventListener("mousedown", down);
            btn.removeEventListener("mouseup", up);
          });
        });

        return () => {
          tickerTween?.kill();
          if (track) track.style.animation = "";
          hoverHandlers.forEach((off) => off());
          ctaHandlers.forEach((off) => off());
        };
      });

      // Reduced motion: no JS animation; CSS already disables marquee/float via media query.
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(".lb-row", { clearProps: "all" });
      });
    });

    return () => ctx.revert();
  }, []);
}