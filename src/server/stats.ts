/**
 * Small aggregation helpers shared by the dashboards.
 */

export interface DatedAmount {
  createdAt: Date;
  amount: number;
}

/** Buckets amounts into the last `days` calendar days (Africa/Algiers dates). */
export function dailySeries(rows: DatedAmount[], days = 30): { day: string; value: number }[] {
  const buckets = new Map<string, number>();
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    buckets.set(dayKey(d), 0);
  }
  for (const row of rows) {
    const key = dayKey(row.createdAt);
    if (buckets.has(key)) {
      buckets.set(key, (buckets.get(key) ?? 0) + row.amount);
    }
  }
  return [...buckets.entries()].map(([day, value]) => ({ day: day.slice(5), value }));
}

function dayKey(d: Date): string {
  // Africa/Algiers is UTC+1 with no DST — shift by one hour instead of
  // pulling Intl into a hot loop.
  const shifted = new Date(d.getTime() + 3600_000);
  return shifted.toISOString().slice(0, 10);
}
