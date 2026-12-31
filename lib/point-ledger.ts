/** Sum signed ledger entries by student. Negative entries are discipline deductions. */
export function sumPointEventsByUser(events: ReadonlyArray<{ userId: string; amount: number }>) {
  const totals = new Map<string, number>();
  for (const event of events) {
    totals.set(event.userId, (totals.get(event.userId) ?? 0) + event.amount);
  }
  return totals;
}

/** Remove a scope's net contribution while keeping a non-negative account balance. */
export function pointsAfterScopedReset(currentPoints: number, scopedNetPoints: number) {
  return Math.max(0, currentPoints - scopedNetPoints);
}
