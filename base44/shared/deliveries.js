// Picks the one canonical DeploymentEvent row among rows that share a delivery_id.
// The platform has no unique constraint, so two concurrent deliveries can both insert; every reader
// (the webhook function and the Operations list) applies this same rule and so agrees on which row counts.
// Rule: earliest created_date, ties broken by the lexicographically smallest id; rows without an id are ignored.
// src/components/operations/DeploymentEvents.jsx carries an identical copy because the platform
// does not allow imports across the base44/ and src/ boundary.
export function pickCanonicalDelivery(rows) {
  const list = Array.isArray(rows) ? rows.filter((row) => row && typeof row.id === "string" && row.id) : [];
  if (!list.length) return null;
  const stamp = (row) => {
    const t = Date.parse(row.created_date ?? "");
    return Number.isNaN(t) ? Number.POSITIVE_INFINITY : t;
  };
  return list.reduce((best, row) => {
    const a = stamp(row);
    const b = stamp(best);
    if (a < b) return row;
    if (a > b) return best;
    return row.id < best.id ? row : best;
  });
}
