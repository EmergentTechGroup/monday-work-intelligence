export default function SkeletonCards({ count = 6, className = "grid gap-4 md:grid-cols-2 xl:grid-cols-3" }) {
  return (
    <div className={className} aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="h-32 animate-pulse rounded-lg border border-border bg-card" />
      ))}
    </div>
  );
}