export default function SkeletonList({ rows = 5, className = "" }) {
  return (
    <div className={`space-y-2 p-4 ${className}`} aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="h-10 animate-pulse rounded-md bg-muted" />
      ))}
    </div>
  );
}