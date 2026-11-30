import { addDays, addMonths, dayKey, weekday } from './dates.ts';
import { tr } from './i18n.ts';
import type { DayKey, Habit, Priority, Repeat, Task } from './types.ts';

/* ───────────── Повторяющиеся задачи ───────────── */

export function nextOccurrence(from: DayKey, repeat: Repeat): DayKey {
  switch (repeat) {
    case 'daily':
      return addDays(from, 1);
    case 'weekdays': {
      let k = addDays(from, 1);
      while (weekday(k) === 0 || weekday(k) === 6) k = addDays(k, 1);
      return k;
    }
    case 'weekly':
      return addDays(from, 7);
    case 'monthly':
      return addMonths(from, 1);
    default:
      return from;
  }
}

/** Следующая дата повторяющейся задачи после выполнения — всегда позже сегодняшнего дня. */
export function nextDueDate(due: DayKey | null, repeat: Repeat, today: DayKey): DayKey {
  let k = nextOccurrence(due ?? today, repeat);
  let guard = 0;
  while (k <= today && guard++ < 1000) k = nextOccurrence(k, repeat);
  return k;
}

/* ───────────── Привычки и серии ───────────── */

export function isScheduled(h: Habit, key: DayKey): boolean {
  return h.days.includes(weekday(key));
}

function firstDay(h: Habit): DayKey {
  let first = dayKey(new Date(h.createdAt));
  for (const k of Object.keys(h.log)) if (k < first) first = k;
  return first;
}

/** Текущая серия: подряд выполненные запланированные дни. Сегодня ещё не «сгорает», пока день не закончился. */
export function habitStreak(h: Habit, today: DayKey): number {
  const first = firstDay(h);
  let key = h.log[today] ? today : addDays(today, -1);
  let streak = 0;
  for (let i = 0; i < 3650 && key >= first; i++) {
    if (h.log[key]) streak++;
    else if (!h.frozen[key] && isScheduled(h, key)) break;
    key = addDays(key, -1);
  }
  return streak;
}

export function bestStreak(h: Habit, today: DayKey): number {
  const first = firstDay(h);
  let best = 0;
  let run = 0;
  let key = first;
  for (let i = 0; i < 3650 && key <= today; i++) {
    if (h.log[key]) {
      run++;
      best = Math.max(best, run);
    } else if (!h.frozen[key] && isScheduled(h, key) && key !== today) {
      run = 0;
    }
    key = addDays(key, 1);
  }
  return best;
}

/** Можно ли «заморозить» вчерашний пропуск, чтобы спасти серию (как в Duolingo). */
export function canFreezeYesterday(h: Habit, today: DayKey): boolean {
  const y = addDays(today, -1);
  if (!isScheduled(h, y) || h.log[y] || h.frozen[y]) return false;
  const withFreeze: Habit = { ...h, frozen: { ...h.frozen, [y]: true } };
  const base = h.log[today] ? 1 : 0;
  return habitStreak(withFreeze, today) > base;
}

/** Доля выполненных запланированных дней за последние N дней. */
export function completionRate(h: Habit, today: DayKey, days = 30): number {
  const first = firstDay(h);
  let planned = 0;
  let done = 0;
  for (let i = 0; i < days; i++) {
    const k = addDays(today, -i);
    if (k < first) break;
    if (isScheduled(h, k) || h.log[k]) {
      if (k === today && !h.log[k]) continue;
      planned++;
      if (h.log[k]) done++;
    }
  }
  return planned ? done / planned : 0;
}

/* ───────────── Задачи ───────────── */

export function isOverdue(t: Task, today: DayKey): boolean {
  return !t.done && !!t.dueDate && t.dueDate < today;
}

export function sortTasks(a: Task, b: Task): number {
  if (a.done !== b.done) return a.done ? 1 : -1;
  const ad = a.dueDate ?? '9999';
  const bd = b.dueDate ?? '9999';
  if (ad !== bd) return ad < bd ? -1 : 1;
  const at = a.dueTime ?? '99:99';
  const bt = b.dueTime ?? '99:99';
  if (at !== bt) return at < bt ? -1 : 1;
  if (a.priority !== b.priority) return a.priority - b.priority;
  return a.createdAt - b.createdAt;
}

export const PRIORITY_XP: Record<Priority, number> = { 1: 15, 2: 10, 3: 5, 4: 0 };

export function taskXp(t: Task): number {
  return 10 + PRIORITY_XP[t.priority] + t.subtasks.length * 2;
}

/* ───────────── Уровни (как в Habitica) ───────────── */

export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

/** уровни, с которых начинается новое звание */
const TITLE_LEVELS = [1, 3, 5, 8, 12, 17, 25] as const;

export function levelTitle(level: number): string {
  const from = [...TITLE_LEVELS].reverse().find((l) => level >= l) ?? 1;
  return tr(`level.${from}`);
}

export function levelInfo(xp: number) {
  const level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, xp)) / 50)) / 2));
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return { level, title: levelTitle(level), current: xp - from, needed: to - from, progress: (xp - from) / (to - from) };
}

