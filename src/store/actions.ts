import { Share } from 'react-native';
import { showToast } from '@/components/Toast';
import { achievementTitle, ACHIEVEMENTS } from '@/lib/achievements';
import { addDays, dayKey, formatDayLabel, formatMinutes } from '@/lib/dates';
import { tr } from '@/lib/i18n';
import { TREE_COLORS, TREE_ICONS, WILTED_ICON } from '@/lib/icons';
import * as fb from '@/lib/feedback';
import { uid } from '@/lib/id';
import { canFreezeYesterday, habitStreak, levelInfo, nextDueDate, taskXp } from '@/lib/logic';
import { cancelAll, cancelNotification, requestSync, scheduleFocusEnd, scheduleSnooze } from '@/lib/notifications';
import type { AppData, DayKey, DayStat, Habit, Settings, Task, TaskList, TimerMode } from '@/lib/types';
import { createDefault, getData, idleTimer, replaceData, update } from './store';

/* ───────────── Общие помощники ───────────── */

function bumpDaily(d: AppData, key: DayKey, patch: Partial<DayStat>): Record<DayKey, DayStat> {
  const cur: DayStat = d.daily[key] ?? { tasks: 0, focusMin: 0, habits: 0, sessions: 0 };
  const next = { ...cur };
  (Object.keys(patch) as (keyof DayStat)[]).forEach((k) => {
    next[k] = Math.max(0, cur[k] + (patch[k] ?? 0));
  });
  return { ...d.daily, [key]: next };
}

function gainXp(amount: number): void {
  if (!amount) return;
  const before = levelInfo(getData().xp).level;
  update((d) => ({ xp: Math.max(0, d.xp + amount) }));
  const after = levelInfo(getData().xp).level;
  if (after > before) {
    update((d) => ({ freezes: Math.min(3, d.freezes + 1) }));
    setTimeout(() => showToast(tr('toast.levelUp', { n: after }), 'party-popper', '#F59E0B'), 400);
    fb.success();
  }
}

export function checkAchievements(): void {
  const d = getData();
  const fresh = ACHIEVEMENTS.filter((a) => !d.achievements[a.id] && a.check(d));
  if (!fresh.length) return;
  const now = Date.now();
  update((s) => ({ achievements: { ...s.achievements, ...Object.fromEntries(fresh.map((a) => [a.id, now])) } }));
  fresh.forEach((a, i) => setTimeout(() => showToast(tr('toast.achievement', { title: achievementTitle(a) }), a.icon, a.color), 900 + i * 2200));
}

const mapTask = (d: AppData, id: string, fn: (t: Task) => Task) => d.tasks.map((t) => (t.id === id ? fn(t) : t));

/* ───────────── Задачи ───────────── */

export type NewTask = Partial<Omit<Task, 'id'>> & { title: string };

export function addTask(input: NewTask): string {
  const d = getData();
  const t: Task = {
    id: uid(),
    notes: '',
    listId: 'inbox',
    priority: 4,
    dueDate: null,
    dueTime: null,
    reminder: null,
    repeat: 'none',
    subtasks: [],
    done: false,
    completedAt: null,
    createdAt: Date.now(),
    pomodoros: 0,
    estimate: 0,
    xpAwarded: 0,
    ...input,
  };
  if (t.dueTime && input.reminder === undefined) t.reminder = d.settings.defaultReminder;
  if (!t.dueTime) t.reminder = null;
  update((s) => ({ tasks: [...s.tasks, t] }));
  fb.tap();
  return t.id;
}

export function updateTask(id: string, patch: Partial<Task>): void {
  update((d) => ({ tasks: mapTask(d, id, (t) => ({ ...t, ...patch })) }));
}

export function deleteTask(id: string): void {
  update((d) => ({
    tasks: d.tasks.filter((t) => t.id !== id),
    timer: d.timer.taskId === id ? { ...d.timer, taskId: null } : d.timer,
  }));
  fb.warning();
}

export function toggleTask(id: string): void {
  const d = getData();
  const t = d.tasks.find((x) => x.id === id);
  if (!t) return;
  const now = new Date();
  const today = dayKey(now);

  if (t.done) {
    const key = t.completedAt ? dayKey(new Date(t.completedAt)) : today;
    update((s) => ({
      tasks: mapTask(s, id, (x) => ({ ...x, done: false, completedAt: null, xpAwarded: 0 })),
      daily: bumpDaily(s, key, { tasks: -1 }),
      counters: {
        ...s.counters,
        tasksDone: Math.max(0, s.counters.tasksDone - 1),
        importantDone: Math.max(0, s.counters.importantDone - (t.priority === 2 ? 1 : 0)),
      },
    }));
    gainXp(-t.xpAwarded);
    fb.tap();
    return;
  }

  const xp = taskXp(t);
  const hour = now.getHours();
  const counters = {
    ...d.counters,
    tasksDone: d.counters.tasksDone + 1,
    importantDone: d.counters.importantDone + (t.priority === 2 ? 1 : 0),
    earlyBird: d.counters.earlyBird + (hour >= 4 && hour < 8 ? 1 : 0),
    nightOwl: d.counters.nightOwl + (hour >= 23 ? 1 : 0),
  };

  if (t.repeat !== 'none') {
    const next = nextDueDate(t.dueDate, t.repeat, today);
    update((s) => ({
      tasks: mapTask(s, id, (x) => ({ ...x, dueDate: next, subtasks: x.subtasks.map((st) => ({ ...st, done: false })) })),
      daily: bumpDaily(s, today, { tasks: 1 }),
      counters,
    }));
    showToast(tr('toast.repeatNext', { xp, when: formatDayLabel(next).toLowerCase() }), 'repeat', '#8B5CF6');
  } else {
    update((s) => ({
      tasks: mapTask(s, id, (x) => ({ ...x, done: true, completedAt: Date.now(), xpAwarded: xp })),
      daily: bumpDaily(s, today, { tasks: 1 }),
      counters,
    }));
    showToast(tr('toast.xp', { xp }), 'check-bold', '#12A15A');
  }
  fb.success();
  gainXp(xp);
  checkAchievements();
}

export function toggleSubtask(taskId: string, subId: string): void {
  const t = getData().tasks.find((x) => x.id === taskId);
  const st = t?.subtasks.find((s) => s.id === subId);
  if (!t || !st) return;
  updateTask(taskId, { subtasks: t.subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s)) });
  gainXp(st.done ? -2 : 2);
  fb.tap();
}

export function moveTask(id: string, dueDate: DayKey | null): void {
  const t = getData().tasks.find((x) => x.id === id);
  updateTask(id, { dueDate, ...(dueDate ? {} : { dueTime: null, reminder: null }) });
  fb.tap();
  if (t) showToast(dueDate ? tr('toast.moved', { when: formatDayLabel(dueDate).toLowerCase() }) : tr('date.noDate'), 'calendar-arrow-right', '#3B82F6');
}

export function moveOverdueToToday(): void {
  const today = dayKey();
  const n = getData().tasks.filter((t) => !t.done && t.dueDate && t.dueDate < today).length;
  update((d) => ({ tasks: d.tasks.map((t) => (!t.done && t.dueDate && t.dueDate < today ? { ...t, dueDate: today } : t)) }));
  fb.success();
  showToast(tr('toast.movedToday', { count: n }), 'calendar-today', '#3B82F6');
}

export async function snoozeTask(id: string, minutes = 10): Promise<void> {
  const t = getData().tasks.find((x) => x.id === id);
  if (!t) return;
  await scheduleSnooze(t.id, t.title, minutes);
  showToast(tr('toast.snooze', { time: formatMinutes(minutes) }), 'alarm', '#F59E0B');
}

/* ───────────── Списки ───────────── */

export function addList(list: Omit<TaskList, 'id'>): string {
  const id = uid();
  update((d) => ({ lists: [...d.lists, { ...list, id }] }));
  return id;
}

export function updateList(id: string, patch: Partial<TaskList>): void {
  update((d) => ({ lists: d.lists.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
}

export function deleteList(id: string): void {
  if (id === 'inbox') return;
  update((d) => ({
    lists: d.lists.filter((l) => l.id !== id),
    tasks: d.tasks.map((t) => (t.listId === id ? { ...t, listId: 'inbox' } : t)),
  }));
}

/* ───────────── Привычки ───────────── */

export type NewHabit = Pick<Habit, 'name' | 'icon' | 'color' | 'days' | 'reminderTime'>;

export function addHabit(h: NewHabit): string {
  const id = uid();
  update((d) => ({ habits: [...d.habits, { ...h, id, log: {}, frozen: {}, createdAt: Date.now(), archived: false }] }));
  fb.tap();
  return id;
}

export function updateHabit(id: string, patch: Partial<Habit>): void {
  update((d) => ({ habits: d.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));
}

export function deleteHabit(id: string): void {
  update((d) => ({ habits: d.habits.filter((h) => h.id !== id) }));
  fb.warning();
}

export function toggleHabit(id: string, key: DayKey = dayKey()): void {
  const h = getData().habits.find((x) => x.id === id);
  if (!h) return;
  const wasDone = !!h.log[key];
  const log = { ...h.log };
  if (wasDone) delete log[key];
  else log[key] = true;
  update((d) => ({
    habits: d.habits.map((x) => (x.id === id ? { ...x, log } : x)),
    daily: bumpDaily(d, key, { habits: wasDone ? -1 : 1 }),
    counters: { ...d.counters, habitChecks: Math.max(0, d.counters.habitChecks + (wasDone ? -1 : 1)) },
  }));
  if (wasDone) {
    gainXp(-5);
    fb.tap();
    return;
  }
  gainXp(5);
  fb.success();
  const today = dayKey();
  const streak = habitStreak({ ...h, log }, today);
  if (key === today && streak > 1) showToast(tr('toast.habitStreak', { name: h.name, days: tr('date.days', { count: streak }) }), 'fire', '#F97316');
  else showToast(tr('toast.xp', { xp: 5 }), h.icon, h.color);
  checkAchievements();
}

export function freezeYesterday(id: string): void {
  const d = getData();
  const h = d.habits.find((x) => x.id === id);
  const today = dayKey();
  if (!h || d.freezes <= 0 || !canFreezeYesterday(h, today)) return;
  const y = addDays(today, -1);
  update((s) => ({
    freezes: s.freezes - 1,
    habits: s.habits.map((x) => (x.id === id ? { ...x, frozen: { ...x.frozen, [y]: true } } : x)),
  }));
  fb.success();
  showToast(tr('toast.freezeSaved'), 'snowflake', '#0EA5E9');
}

/* ───────────── Фокус-таймер (Помодоро + «Лес») ───────────── */

export function setTimerMode(mode: TimerMode): void {
  const d = getData();
  if (d.timer.running || d.timer.paused) return;
  update((s) => ({ timer: idleTimer(mode, s.settings, s.timer.taskId) }));
  fb.tap();
}

export function setTimerTask(taskId: string | null): void {
  update((d) => ({ timer: { ...d.timer, taskId } }));
}

export function adjustTimer(deltaMin: number): void {
  const t = getData().timer;
  if (t.running || t.paused) return;
  const sec = Math.min(180 * 60, Math.max(60, t.durationSec + deltaMin * 60));
  update((d) => ({ timer: { ...d.timer, durationSec: sec, remainingSec: sec } }));
  fb.tap();
}

export async function startTimer(): Promise<void> {
  const d = getData();
  const t = d.timer;
  if (t.running) return;
  const remaining = t.paused ? t.remainingSec : t.durationSec;
  const endsAt = Date.now() + remaining * 1000;
  update((s) => ({
    timer: { ...s.timer, running: true, paused: false, endsAt, remainingSec: remaining, startedAt: t.paused ? t.startedAt : Date.now(), notificationId: null },
  }));
  fb.impact();
  const task = t.taskId ? d.tasks.find((x) => x.id === t.taskId) : undefined;
  const nid = await scheduleFocusEnd(endsAt, t.mode, task?.title);
  const cur = getData().timer;
  if (cur.running && cur.endsAt === endsAt) update((s) => ({ timer: { ...s.timer, notificationId: nid } }));
  else void cancelNotification(nid);
}

export function pauseTimer(): void {
  const t = getData().timer;
  if (!t.running) return;
  const remainingSec = Math.max(1, Math.ceil((t.endsAt - Date.now()) / 1000));
  void cancelNotification(t.notificationId);
  update((d) => ({ timer: { ...d.timer, running: false, paused: true, remainingSec, notificationId: null } }));
  fb.tap();
}

/** Остановить таймер. Во время фокуса это «сдаться» — растение вянет, как в Forest. */
export function stopTimer(): void {
  const d = getData();
  const t = d.timer;
  void cancelNotification(t.notificationId);
  if (t.mode === 'focus' && (t.running || t.paused)) {
    const left = t.running ? Math.max(0, (t.endsAt - Date.now()) / 1000) : t.remainingSec;
    const minutes = Math.floor((t.durationSec - left) / 60);
    if (minutes >= 1) {
      update((s) => ({
        sessions: [
          ...s.sessions,
          { id: uid(), startedAt: t.startedAt, endedAt: Date.now(), minutes, taskId: t.taskId, success: false, tree: WILTED_ICON },
        ].slice(-3000),
      }));
    }
    showToast(tr('toast.wilted'), WILTED_ICON, '#9CA3AF');
    fb.warning();
  }
  update((s) => ({ timer: idleTimer('focus', s.settings, t.taskId) }));
}

export function completeTimer(): void {
  const d = getData();
  const t = d.timer;
  if (!t.running) return;
  if (t.mode === 'focus') {
    const minutes = Math.round(t.durationSec / 60);
    const treeIndex = Math.floor(Math.random() * TREE_ICONS.length);
    const tree = TREE_ICONS[treeIndex];
    const cycle = d.focusCycle + 1;
    const nextMode: TimerMode = cycle % Math.max(1, d.settings.longEvery) === 0 ? 'long' : 'short';
    const key = dayKey(new Date(t.endsAt));
    update((s) => ({
      sessions: [
        ...s.sessions,
        { id: uid(), startedAt: t.startedAt, endedAt: t.endsAt, minutes, taskId: t.taskId, success: true, tree },
      ].slice(-3000),
      daily: bumpDaily(s, key, { focusMin: minutes, sessions: 1 }),
      counters: { ...s.counters, sessionsDone: s.counters.sessionsDone + 1, focusMin: s.counters.focusMin + minutes },
      focusCycle: cycle,
      tasks: t.taskId ? mapTask(s, t.taskId, (x) => ({ ...x, pomodoros: x.pomodoros + 1 })) : s.tasks,
      timer: idleTimer(nextMode, s.settings, t.taskId),
    }));
    showToast(tr('toast.treeGrown', { xp: minutes * 2 }), tree, TREE_COLORS[treeIndex]);
    fb.success();
    gainXp(minutes * 2);
    checkAchievements();
    if (getData().settings.autoStartBreak) void startTimer();
  } else {
    update((s) => ({ timer: idleTimer('focus', s.settings, t.taskId) }));
    showToast(tr('toast.breakOver'), 'arm-flex', '#F97316');
    fb.success();
  }
}

export function skipBreak(): void {
  const t = getData().timer;
  void cancelNotification(t.notificationId);
  update((s) => ({ timer: idleTimer('focus', s.settings, t.taskId) }));
  fb.tap();
}

/* ───────────── Настройки и данные ───────────── */

export function updateSettings(patch: Partial<Settings>): void {
  update((d) => {
    const settings = { ...d.settings, ...patch };
    const timer = d.timer.running || d.timer.paused ? d.timer : idleTimer(d.timer.mode, settings, d.timer.taskId);
    return { settings, timer };
  });
}

export async function resetAllData(): Promise<void> {
  await cancelAll();
  const fresh = createDefault(false);
  // язык интерфейса сохраняем — сброс касается только данных
  replaceData({ ...fresh, settings: { ...fresh.settings, language: getData().settings.language } });
  requestSync(getData(), true);
}

export async function exportData(): Promise<void> {
  await Share.share({ message: JSON.stringify(getData(), null, 2), title: tr('export.title') });
}
