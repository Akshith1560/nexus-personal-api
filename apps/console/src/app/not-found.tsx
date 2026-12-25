import Link from "next/link";

export default function NotFound() {
  return (
    <section className="focus-block">
      <small className="eyebrow">HTTP 404</small>
      <h1 className="oneui-title">Page not found</h1>
      <p className="oneui-subtitle">
        The requested NEXUS console route does not exist. Use the navigation rail or jump back to
        the Overview dashboard.
      </p>
      <div className="row">
        <Link className="btn primary" href="/">
          Back to Overview
        </Link>
        <Link className="btn" href="/docs">
          Open Documentation
        </Link>
      </div>
    </section>
  );
}
