"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const Sculpture = dynamic(() => import("./sculpture"), { ssr: false });

export function NexusEmblemSvg({ size = "100%" }: { size?: number | string }) {
  return (
    <svg
      viewBox="0 0 240 240"
      width={size}
      height={size}
      fill="none"
      role="img"
      aria-label="NEXUS three-loop interlocking geometric emblem"
    >
      <defs>
        <linearGradient id="nexus-cobalt" x1="20" y1="20" x2="200" y2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="45%" stopColor="#1d4ed8" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
        <linearGradient id="nexus-violet" x1="210" y1="40" x2="40" y2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="50%" stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#4c1d95" />
        </linearGradient>
        <linearGradient id="nexus-cyan" x1="30" y1="180" x2="210" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="50%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#7dd3fc" />
        </linearGradient>
      </defs>

      {/* Loop 1: Top Cobalt Loop */}
      <ellipse
        cx="120"
        cy="88"
        rx="54"
        ry="54"
        stroke="url(#nexus-cobalt)"
        strokeWidth="18"
      />
      {/* Loop 2: Bottom-Left Violet Loop */}
      <ellipse
        cx="86"
        cy="144"
        rx="54"
        ry="54"
        stroke="url(#nexus-violet)"
        strokeWidth="18"
      />
      {/* Loop 3: Bottom-Right Cyan-Blue Loop */}
      <ellipse
        cx="154"
        cy="144"
        rx="54"
        ry="54"
        stroke="url(#nexus-cyan)"
        strokeWidth="18"
      />
      {/* Crisp interlocking over-arcs for authentic 3D weave depth */}
      <path
        d="M 164 118 A 54 54 0 0 1 120 142"
        stroke="url(#nexus-cobalt)"
        strokeWidth="18"
        strokeLinecap="round"
      />
      <path
        d="M 76 92 A 54 54 0 0 1 124 106"
        stroke="url(#nexus-violet)"
        strokeWidth="18"
        strokeLinecap="round"
      />
      <path
        d="M 118 186 A 54 54 0 0 1 102 140"
        stroke="url(#nexus-cyan)"
        strokeWidth="18"
        strokeLinecap="round"
      />
      {/* Subtle studio specular rim highlight */}
      <circle
        cx="120"
        cy="88"
        r="54"
        stroke="#ffffff"
        strokeOpacity="0.22"
        strokeWidth="2"
      />
    </svg>
  );
}

export function Art({
  enabled,
  reducedMotion = false,
}: {
  enabled: boolean;
  reducedMotion?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [gpu, setGpu] = useState(false);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    function check() {
      if (!enabled || reducedMotion || media.matches) {
        setGpu(false);
        return;
      }
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("webgl2") || canvas.getContext("webgl");
        setGpu(Boolean(ctx));
      } catch {
        setGpu(false);
      }
    }
    check();
    media.addEventListener("change", check);
    return () => media.removeEventListener("change", check);
  }, [enabled, reducedMotion]);

  return (
    <div ref={containerRef} className="art" aria-label="NEXUS 3D Emblem">
      {gpu ? (
        <Sculpture
          fallback={() => setGpu(false)}
          reducedMotion={reducedMotion}
          inView={inView}
        />
      ) : (
        <NexusEmblemSvg />
      )}
    </div>
  );
}
