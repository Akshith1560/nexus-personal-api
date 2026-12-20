"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
const Sculpture = dynamic(() => import("./sculpture"), { ssr: false });
export function Art({ enabled }: { enabled: boolean }) {
  const [gpu, set] = useState(false);
  useEffect(() => {
    const media = matchMedia(
      "(prefers-reduced-motion: reduce), (max-width: 700px)",
    );
    function check() {
      set(
        enabled &&
          !media.matches &&
          !!document.createElement("canvas").getContext("webgl2"),
      );
    }
    check();
    media.addEventListener("change", check);
    return () => media.removeEventListener("change", check);
  }, [enabled]);
  return (
    <div className="art" aria-hidden>
      {gpu ? (
        <Sculpture fallback={() => set(false)} />
      ) : (
        <svg viewBox="-160 -160 320 320">
          <defs>
            <linearGradient id="ice" x1="0" x2="1" y1=".2" y2=".9">
              <stop stopColor="#dcfaff" />
              <stop offset=".18" stopColor="#53bdff" />
              <stop offset=".43" stopColor="#394ae6" />
              <stop offset=".65" stopColor="#967bff" />
              <stop offset=".85" stopColor="#274bcc" />
              <stop offset="1" stopColor="#92fcff" />
            </linearGradient>
          </defs>
          {[0, 120, 240].map((a) => (
            <g key={a} transform={"rotate(" + a + ")"}>
              <path
                id={"arc" + a}
                d="M-77 48C-120 -68 -22 -167 45 -96S45 15 -3 39"
                stroke="url(#ice)"
                strokeWidth="46"
                fill="none"
                strokeLinecap="round"
              />
              <use
                href={"#arc" + a}
                transform="translate(0,-12)"
                style={{ strokeWidth: 3, opacity: 0.56 }}
              />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}
