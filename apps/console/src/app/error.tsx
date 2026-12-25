"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="focus-block" role="alert">
      <small className="eyebrow">Runtime Error Boundary</small>
      <h1 className="oneui-title">Something went wrong</h1>
      <p className="oneui-subtitle">
        {error.message || "An unexpected client error occurred while rendering this view."}
      </p>
      <div className="row">
        <button className="btn primary" onClick={() => reset()}>
          Try again
        </button>
        <Link className="btn" href="/">
          Return to Overview
        </Link>
      </div>
    </section>
  );
}
