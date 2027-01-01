const GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;

export function isEligibleForDiscipline(publishedAt: Date, firstViewedAt: Date | null, now: Date) {
  const deadline = publishedAt.getTime() + GRACE_PERIOD_MS;
  return now.getTime() >= deadline && (!firstViewedAt || firstViewedAt.getTime() > deadline);
}

/** Never deduct more than the student's non-negative available balance. */
export function calculateDisciplineDeduction(balance: number, assignedPoints: number) {
  const safeBalance = Number.isFinite(balance) ? Math.max(0, Math.trunc(balance)) : 0;
  const safeAssigned = Number.isFinite(assignedPoints) ? Math.max(0, Math.trunc(assignedPoints)) : 0;
  return Math.min(safeBalance, safeAssigned);
}
