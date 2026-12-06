/**
 * Date and status helpers shared by the backend functions that summarise the portfolio
 * (buildRiskSnapshot and createMorningBrief). Plain module: no handler, no side effects.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Today's calendar date (YYYY-MM-DD) in the app's reporting timezone. */
export const todayInNewYork = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

/** Whole days a due date is past, or 0 when it is not overdue. */
export const daysOverdue = (dueDate: string, today: string) => {
  if (!dueDate) return 0;
  const diff = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dueDate}T00:00:00Z`)) / DAY_MS);
  return diff > 0 ? diff : 0;
};

/** The two statuses that mean the work has stopped moving. */
export const isStalled = (status: string) => status === "Blocked" || status === "Stuck";