/**
 * A small inline sparkline. Values are risk scores, so the vertical scale is fixed at 0-100
 * to keep one board's shape comparable with another's rather than auto-zooming on noise.
 */
export default function Sparkline({ values = [], tone = "text-muted-foreground", width = 120, height = 32 }) {
  if (!values.length) return null;
  const points = values.length === 1 ? [values[0], values[0]] : values;
  const stepX = width / (points.length - 1);
  const coords = points.map((value, index) => {
    const clamped = Math.max(0, Math.min(100, Number(value) || 0));
    const y = height - 2 - (clamped / 100) * (height - 4);
    return `${(index * stepX).toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`h-8 w-full ${tone}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polyline
        points={coords.join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}