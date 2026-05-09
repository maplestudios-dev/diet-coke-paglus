import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/* ── layout constants ─────────────────────────────────────────────── */

// Desktop: can sits in an "alley" on the far right to avoid content.
// Mobile: can hugs the right edge at reduced opacity.
// Desktop: can sits in the gutter between hero text (col 1-7) and stat cards (col 8-12)
const DESKTOP_RIGHT = "56%";    // centered in the gap
const DESKTOP_LEFT  = "-4%";    // off the left edge, peeking in
const MOBILE_RIGHT  = "80%";    // right edge, clear of content
const MOBILE_LEFT   = "-8%";    // off left edge

// Sections that contain dense content where the can should fade out
const DENSE_SELECTORS = "#leaderboard, #eligibility, #insights";

/* ── component ────────────────────────────────────────────────────── */

export const FloatingCan = ({ className = "" }: { className?: string }) => {
  const canRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!canRef.current) return;
    const can = canRef.current;
    const sections = Array.from(document.querySelectorAll("main > section"));
    if (!sections.length) return;

    const isMobile = () => window.innerWidth < 768;

    // ── 1. Gentle perpetual bob (never fights ScrollTrigger) ──────
    const bob = gsap.to(can.querySelector("img")!, {
      y: -14,
      rotation: 3,
      duration: 3,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });

    // ── 2. Build a single scrubbed timeline for the whole page ─────
    //    This avoids competing onUpdate tweens that cause jitter.
    const tl = gsap.timeline();
    const denseSections = new Set(
      Array.from(document.querySelectorAll(DENSE_SELECTORS))
    );

    sections.forEach((section, i) => {
      const isEven = i % 2 === 0;
      const mobile = isMobile();
        // On hero (i===0) use a centered position between text and cards
        const heroPos = mobile ? "70%" : "52%";
      const xTarget = isEven
          ? (i === 0 ? heroPos : (mobile ? MOBILE_RIGHT : DESKTOP_RIGHT))
          : (mobile ? MOBILE_LEFT : DESKTOP_LEFT);
      const rot = isEven ? 8 : -8;
      const isDense = denseSections.has(section);
      // Fade out near dense content; hero section gets full visibility
      const targetOpacity = isDense ? (mobile ? 0.08 : 0.15) : (i === 0 ? (mobile ? 0.35 : 0.6) : (mobile ? 0.2 : 0.4));
      const targetScale = i === 0 ? 1 : 0.8;

      tl.to(can, {
        left: xTarget,
        rotation: rot,
        scale: targetScale,
        opacity: targetOpacity,
        duration: 1, // relative duration within timeline
        ease: "power3.inOut",
      });
    });

    // One ScrollTrigger scrubs the whole timeline — buttery smooth
    const mainST = ScrollTrigger.create({
      trigger: "main",
      start: "top top",
      end: "bottom bottom",
      scrub: 2,       // higher = smoother, less jitter on fast scroll
      animation: tl,
    });

    // ── 3. Overlap avoidance: dynamically lower z-index near cards ─
    const denseTriggers: ScrollTrigger[] = [];
    denseSections.forEach((section) => {
      denseTriggers.push(
        ScrollTrigger.create({
          trigger: section,
          start: "top 90%",
          end: "bottom 10%",
          onEnter: () => { can.style.zIndex = "0"; },
          onLeave: () => { can.style.zIndex = "2"; },
          onEnterBack: () => { can.style.zIndex = "0"; },
          onLeaveBack: () => { can.style.zIndex = "2"; },
        })
      );
    });

    // ── 4. Subtle mouse parallax (desktop only, additive via x) ───
    const handleMouseMove = (e: MouseEvent) => {
      if (isMobile()) return;
      const xShift = (e.clientX / window.innerWidth - 0.5) * 20;
      gsap.to(can, {
        x: xShift,
        duration: 1.5,
        ease: "power2.out",
        overwrite: "auto",
      });
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    // ── 5. Recalculate on resize ──────────────────────────────────
    const handleResize = () => ScrollTrigger.refresh();
    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      bob.kill();
      tl.kill();
      mainST.kill();
      denseTriggers.forEach((t) => t.kill());
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <div
      ref={canRef}
      className={`fixed top-1/2 -translate-y-1/2 select-none pointer-events-none drop-shadow-[0_16px_48px_rgba(247,0,0,0.2)] will-change-[transform,opacity,left] ${className}`}
      style={{
        left: "52%",
        zIndex: 2,
        width: "clamp(70px, 14vw, 190px)",
        opacity: 0.55,
      }}
    >
      <img
        src="/diet-coke-can.png"
        alt="Can Gang Diet Coke"
        className="w-full h-auto object-contain"
        draggable={false}
      />
    </div>
  );
};
