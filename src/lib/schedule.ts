import { addDays, dayKey, formatRange, parseDay, weekday } from './dates.ts';
import { isScheduled, nextOccurrence } from './logic.ts';
import type { DayKey, Habit, Task } from './types.ts';

/**
 * Раскладка задач и привычек по таблице «день × час» для экрана «Неделя».
 * Чистая логика без UI — покрыта тестами.
 */

export type ScheduleItem =
  | {
      kind: 'task';
      key: string;
      task: Task;
      day: DayKey;
      time: string | null;
      /** будущий повтор повторяющейся задачи (сама задача хранится один раз) */
      projected: boolean;
    }
  | { kind: 'habit'; key: string; habit: Habit; day: DayKey; time: string; done: boolean };

export interface DayCount {
  total: number;
  done: number;
}

export interface Schedule {
  days: DayKey[];
  /** задачи с датой, но без времени */
  allDay: Record<DayKey, ScheduleItem[]>;
  /** ключ — slotKey(day, hour) */
  slots: Record<string, ScheduleItem[]>;
  counts: Record<DayKey, DayCount>;
  total: DayCount;
}

export const HOURS = Array.from({ length: 24 }, (_, h) => h);

export const slotKey = (day: DayKey, hour: number) => `${day}|${hour}`;

export const hourOf = (time: string) => Number(time.slice(0, 2));

/** Понедельник недели, в которую входит день. */
export function startOfWeek(key: DayKey): DayKey {
  return addDays(key, -((weekday(key) + 6) % 7));
}

export function daysFrom(start: DayKey, span: number): DayKey[] {
  return Array.from({ length: span }, (_, i) => addDays(start, i));
}

/** «30 ноября – 6 декабря», «1 – 7 декабря», «30 ноября». */
export function rangeLabel(days: DayKey[]): string {
  const a = parseDay(days[0]);
  const b = parseDay(days[days.length - 1]);
  return formatRange(a, b);
}

function sortItems(a: ScheduleItem, b: ScheduleItem): number {
  const ta = a.time ?? '';
  const tb = b.time ?? '';
  if (ta !== tb) return ta < tb ? -1 : 1;
  if (a.kind !== b.kind) return a.kind === 'task' ? -1 : 1;
  if (a.kind === 'task' && b.kind === 'task') {
    if (a.task.done !== b.task.done) return a.task.done ? 1 : -1;
    return a.task.priority - b.task.priority;
  }
  return 0;
}

export function buildSchedule(tasks: Task[], habits: Habit[], days: DayKey[], today: DayKey): Schedule {
  const first = days[0];
  const last = days[days.length - 1];
  const inRange = new Set(days);
  const allDay: Record<DayKey, ScheduleItem[]> = {};
  const slots: Record<string, ScheduleItem[]> = {};
  const counts: Record<DayKey, DayCount> = {};
  for (const k of days) {
    allDay[k] = [];
    counts[k] = { total: 0, done: 0 };
  }
  const total: DayCount = { total: 0, done: 0 };

  const place = (item: ScheduleItem) => {
    if (item.time) (slots[slotKey(item.day, hourOf(item.time))] ??= []).push(item);
    else allDay[item.day].push(item);
    if (item.kind === 'task') {
      const done = item.task.done && !item.projected;
      counts[item.day].total++;
      total.total++;
      if (done) {
        counts[item.day].done++;
        total.done++;
      }
    }
  };

  for (const task of tasks) {
    if (!task.dueDate) continue;
    if (inRange.has(task.dueDate)) {
      place({ kind: 'task', key: `${task.id}@${task.dueDate}`, task, day: task.dueDate, time: task.dueTime, projected: false });
    }
    // Повторяющаяся задача хранится один раз — показываем её будущие повторы (не раньше сегодняшнего дня).
    if (task.repeat === 'none' || task.done) continue;
    let k = nextOccurrence(task.dueDate, task.repeat);
    for (let guard = 0; k <= last && guard < 5000; guard++) {
      if (k >= first && k >= today && inRange.has(k)) {
        place({ kind: 'task', key: `${task.id}@${k}`, task, day: k, time: task.dueTime, projected: true });
      }
      k = nextOccurrence(k, task.repeat);
    }
  }

  for (const habit of habits) {
    if (habit.archived || !habit.reminderTime) continue;
    const born = dayKey(new Date(habit.createdAt));
    for (const k of days) {
      if (k < born || !isScheduled(habit, k)) continue;
      place({ kind: 'habit', key: `${habit.id}@${k}`, habit, day: k, time: habit.reminderTime, done: !!habit.log[k] });
    }
  }

  for (const k of days) allDay[k].sort(sortItems);
  for (const s of Object.values(slots)) s.sort(sortItems);

  return { days, allDay, slots, counts, total };
}
