import type { IconName } from './icons.ts';
import type { LangSetting } from './i18n.ts';

export type DayKey = string; // YYYY-MM-DD (локальное время)

/** 1 — срочно и важно, 2 — важно, 3 — срочно, 4 — без приоритета (матрица Эйзенхауэра) */
export type Priority = 1 | 2 | 3 | 4;
export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  listId: string;
  priority: Priority;
  dueDate: DayKey | null;
  dueTime: string | null; // HH:mm
  /** за сколько минут до срока напомнить; null — без напоминания */
  reminder: number | null;
  repeat: Repeat;
  subtasks: Subtask[];
  done: boolean;
  completedAt: number | null;
  createdAt: number;
  pomodoros: number;
  estimate: number;
  xpAwarded: number;
}

export interface TaskList {
  id: string;
  name: string;
  /** глиф Material Design Icons */
  icon: IconName;
  color: string;
}

export interface Habit {
  id: string;
  name: string;
  icon: IconName;
  color: string;
  /** дни недели: 0 — воскресенье … 6 — суббота */
  days: number[];
  reminderTime: string | null;
  log: Record<DayKey, true>;
  frozen: Record<DayKey, true>;
  createdAt: number;
  archived: boolean;
}

export interface FocusSession {
  id: string;
  startedAt: number;
  endedAt: number;
  minutes: number;
  taskId: string | null;
  success: boolean;
  /** какое дерево выросло (глиф) */
  tree: IconName;
}

export type TimerMode = 'focus' | 'short' | 'long';

export interface TimerState {
  mode: TimerMode;
  running: boolean;
  paused: boolean;
  durationSec: number;
  /** момент окончания, когда таймер идёт */
  endsAt: number;
  /** остаток, когда таймер на паузе или не запущен */
  remainingSec: number;
  startedAt: number;
  taskId: string | null;
  notificationId: string | null;
}

export interface DayStat {
  tasks: number;
  focusMin: number;
  habits: number;
  sessions: number;
}

export interface Counters {
  tasksDone: number;
  sessionsDone: number;
  focusMin: number;
  habitChecks: number;
  importantDone: number;
  earlyBird: number;
  nightOwl: number;
}

export interface Settings {
  name: string;
  /** язык интерфейса: ru, uz, en или как в системе */
  language: LangSetting;
  morningEnabled: boolean;
  morningTime: string;
  eveningEnabled: boolean;
  eveningTime: string;
  focusMin: number;
  shortMin: number;
  longMin: number;
  longEvery: number;
  autoStartBreak: boolean;
  haptics: boolean;
  defaultReminder: number;
}

export interface AppData {
  version: 1;
  tasks: Task[];
  lists: TaskList[];
  habits: Habit[];
  sessions: FocusSession[];
  xp: number;
  freezes: number;
  daily: Record<DayKey, DayStat>;
  counters: Counters;
  achievements: Record<string, number>;
  settings: Settings;
  timer: TimerState;
  focusCycle: number;
}
