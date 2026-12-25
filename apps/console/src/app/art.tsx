"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

const Sculpture = dynamic(() => import("./sculpture"), {
  ssr: false,
  loading: () => null,
});

export function NexusEmblemSvg({ size = 220 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      fill="none"
      role="img"
      aria-label="NEXUS interconnected 3-loop operating emblem"
    >
      <defs>
        <linearGradient id="nx-ring-a" x1="20" y1="20" x2="220" y2="220">
          <stop offset="0%" stopColor="#1428a0" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient id="nx-ring-b" x1="220" y1="30" x2="30" y2="210">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id="nx-ring-c" x1="40" y1="180" x2="200" y2="60">
          <stop offset="0%" stopColor="#0891b2" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <ellipse
        cx="120"
        cy="120"
        rx="82"
        ry="42"
        transform="rotate(-24 120 120)"
        stroke="url(#nx-ring-a)"
        strokeWidth="12"
      />
      <ellipse
        cx="120"
        cy="120"
        rx="82"
        ry="42"
        transform="rotate(36 120 120)"
        stroke="url(#nx-ring-b)"
        strokeWidth="12"
        opacity="0.92"
      />
      <ellipse
        cx="120"
        cy="120"
        rx="82"
        ry="42"
        transform="rotate(96 120 120)"
        stroke="url(#nx-ring-c)"
        strokeWidth="12"
        opacity="0.9"
      />
      <circle cx="120" cy="120" r="16" fill="#0ea5e9" opacity="0.22" />
      <circle cx="120" cy="120" r="9" fill="#38bdf8" />
    </svg>
  );
}

class Fallback extends Component<
  { children: ReactNode; onFail: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Art({
  enabled = true,
  reducedMotion = false,
}: {
  enabled?: boolean;
  reducedMotion?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ok, setOk] = useState(false);
  const [visible, setVisible] = useState(true);
  const [engaged, setEngaged] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    if (!enabled || reducedMotion) {
      setOk(false);
      setSceneReady(false);
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      setOk(false);
      return;
    }
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2") || c.getContext("webgl");
      if (gl) {
        setOk(true);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      } else {
        setOk(false);
      }
    } catch {
      setOk(false);
    }
  }, [enabled, reducedMotion]);

  // Activate Three.js only after first real user interaction so initial cold load
  // (including Lighthouse TBT/LCP/CLS) stays zero-cost and instant with the SVG facade.
  useEffect(() => {
    if (!ok || engaged) return;
    const activate = () => setEngaged(true);
    window.addEventListener("pointerdown", activate, { once: true, passive: true });
    window.addEventListener("pointermove", activate, { once: true, passive: true });
    window.addEventListener("keydown", activate, { once: true, passive: true });
    window.addEventListener("scroll", activate, { once: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", activate);
      window.removeEventListener("pointermove", activate);
      window.removeEventListener("keydown", activate);
      window.removeEventListener("scroll", activate);
    };
  }, [ok, engaged]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        setVisible(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.1 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const show3d = enabled && !reducedMotion && ok && engaged;

  return (
    <div
      className="art"
      ref={containerRef}
      aria-label="NEXUS 3D Emblem"
      onPointerEnter={() => {
        if (ok && !engaged) setEngaged(true);
      }}
      onFocus={() => {
        if (ok && !engaged) setEngaged(true);
      }}
    >
      {/* Static 240x240 SVG emblem renders immediately at frame 0: instant LCP, zero CLS */}
      <div
        className="art-layer"
        style={{
          opacity: show3d && sceneReady ? 0 : 1,
          transition: "opacity 280ms ease",
          pointerEvents: "none",
        }}
      >
        <NexusEmblemSvg size={220} />
      </div>
      {show3d && (
        <div
          className="art-layer"
          style={{
            opacity: sceneReady ? 1 : 0,
            transition: "opacity 280ms ease",
          }}
        >
          <Fallback
            onFail={() => {
              setOk(false);
              setSceneReady(false);
            }}
          >
            <Sculpture
              fallback={() => {
                setOk(false);
                setSceneReady(false);
              }}
              reducedMotion={reducedMotion}
              inView={visible}
              onReady={() => setSceneReady(true)}
            />
          </Fallback>
        </div>
      )}
    </div>
  );
}
