"use client";

import { useEffect, useState } from "react";

export default function VayoIntro() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem("povaa-intro-seen") === "1") {
        setVisible(false);
        return;
      }
      window.sessionStorage.setItem("povaa-intro-seen", "1");
    } catch {
      // If storage is unavailable, the intro still plays for this visit.
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timeout = window.setTimeout(() => setVisible(false), reducedMotion ? 450 : 2100);
    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div className="vayo-intro-screen" role="status" aria-label="POVAA is getting ready">
      <div className="vayo-intro-content">
        <div className="vayo-intro-wheel" aria-hidden="true">
          <svg viewBox="0 0 100 100" focusable="false">
            <circle cx="50" cy="50" r="42" />
            <circle cx="50" cy="50" r="34" />
            <path d="M50 46V17 M45 54 24 68 M55 54 76 68" />
            <circle cx="50" cy="50" r="8" />
            <circle cx="50" cy="24" r="2.4" />
            <circle cx="27" cy="64" r="2.4" />
            <circle cx="73" cy="64" r="2.4" />
          </svg>
        </div>
        <div className="vayo-intro-wordmark">POVAA<span>.</span></div>
        <p className="vayo-intro-tagline">YOUR DRIVE. OUR DRIVER.</p>
        <div className="vayo-intro-progress" aria-hidden="true"><span /></div>
      </div>
      <span className="vayo-intro-caption">GETTING THINGS IN MOTION</span>
    </div>
  );
}
