export default function Loading() {
  return (
    <section className="focus-block" aria-busy="true" role="status">
      <div className="skeleton-line lg" />
      <div className="skeleton-line md" />
      <div className="skeleton-line sm" />
    </section>
  );
}
