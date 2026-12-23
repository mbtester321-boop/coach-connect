/** Workouts in a plan sit on a day (1-7) of a week (1-52). */

export const MAX_WEEKS = 52;
export const DAYS_PER_WEEK = 7;

export type Slot = { week: number; day: number };
type Scheduled = Slot & { order_index: number };

const inRange = (value: unknown, max: number) =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= max;

export const isValidSlot = (slot: Partial<Slot> | null | undefined): slot is Slot =>
  inRange(slot?.week, MAX_WEEKS) && inRange(slot?.day, DAYS_PER_WEEK);

export const bySchedule = (a: Scheduled, b: Scheduled) =>
  a.week - b.week || a.day - b.day || a.order_index - b.order_index;

/** Groups workouts (already sorted with bySchedule) by week. */
export function groupByWeek<T extends Scheduled>(items: T[]) {
  const weeks: { week: number; items: T[] }[] = [];
  for (const item of items) {
    const last = weeks.at(-1);
    if (last?.week === item.week) last.items.push(item);
    else weeks.push({ week: item.week, items: [item] });
  }
  return weeks;
}

/** Where a new workout goes by default: the day after the last one. */
export function nextSlot(items: Scheduled[]): Slot {
  const last = [...items].sort(bySchedule).at(-1);
  if (!last) return { week: 1, day: 1 };
  if (last.day < DAYS_PER_WEEK) return { week: last.week, day: last.day + 1 };
  return { week: Math.min(last.week + 1, MAX_WEEKS), day: 1 };
}

/** The weeks a coach can pick: every week used so far plus one more. */
export function weekOptions(items: Slot[]) {
  const highest = Math.max(0, ...items.map((item) => item.week));
  return Array.from({ length: Math.min(highest + 1, MAX_WEEKS) }, (_, i) => i + 1);
}

export const dayOptions = Array.from({ length: DAYS_PER_WEEK }, (_, i) => i + 1);
