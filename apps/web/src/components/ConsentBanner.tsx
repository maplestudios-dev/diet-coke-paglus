/**
 * ConsentBanner.tsx
 *
 * Shown on first visit before any fingerprinting occurs.
 * Satisfies India DPDP Act 2023 + GDPR consent requirements.
 * Stored in localStorage["fc_consent"] so it only shows once.
 */

import { useState, useEffect } from "react";
import { ShieldCheck } from "lucide-react";

type Props = {
  /** Called when user accepts — fingerprinting can now begin */
  onAccept: () => void;
};

export const ConsentBanner = ({ onAccept }: Props) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const already = localStorage.getItem("fc_consent");
    if (!already) setVisible(true);
  }, []);

  const accept = () => {
    localStorage.setItem("fc_consent", new Date().toISOString());
    setVisible(false);
    onAccept();
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Privacy consent"
      className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-ink/90 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg border-2 border-background/20 bg-[#111] p-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <ShieldCheck className="h-5 w-5 text-primary shrink-0" />
          <span className="mono text-[10px] uppercase tracking-[0.3em] text-background/70">
            Privacy · Data Use Notice
          </span>
        </div>

        {/* Body */}
        <h2 className="display text-3xl text-background mb-4 leading-tight">
          Before you enter<span className="text-primary">.</span>
        </h2>
        <div className="space-y-3 mono text-xs leading-[1.8] text-background/60">
          <p>
            Can Gang assigns you a permanent anonymous handle using signals from
            your browser (screen size, GPU, audio hardware, timezone). No email.
            No phone number. No account required.
          </p>
          <p>
            We do <span className="text-background">not</span> collect your name,
            IMEI, or any data that identifies you personally. Your handle is
            yours to keep — even if you switch devices, you can recover it by
            typing it in.
          </p>
          <p>
            By tapping{" "}
            <span className="text-primary font-bold">Enter Can Gang</span>, you
            agree to this data use as required by India's Digital Personal Data
            Protection Act 2023.
          </p>
        </div>

        {/* Actions */}
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <button
            onClick={accept}
            id="consent-accept-btn"
            className="flex-1 h-12 bg-primary text-white mono text-xs font-bold uppercase tracking-[0.25em] hover:translate-x-[2px] hover:translate-y-[2px] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Enter Can Gang →
          </button>
          <a
            href="https://www.meity.gov.in/ebook/dpdpact2023"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 h-12 flex items-center justify-center border-2 border-background/20 text-background/50 mono text-xs uppercase tracking-[0.2em] hover:border-background/50 transition"
          >
            DPDP Act ↗
          </a>
        </div>
      </div>
    </div>
  );
};
