import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { addDays, dayKey } from '@/lib/dates';
import { uid } from '@/lib/id';
import type { AppData, Settings, Task, TimerState } from '@/lib/types';

const STORAGE_KEY = 'productive-mode/data/v1';

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  morningEnabled: true,
  morningTime: '09:00',
  eveningEnabled: true,
  eveningTime: '21:00',
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  longEvery: 4,
  autoStartBreak: false,
  haptics: true,
  defaultReminder: 0,
};

export function idleTimer(mode: TimerState['mode'], settings: Settings, taskId: string | null = null): TimerState {
  const min = mode === 'focus' ? settings.focusMin : mode === 'short' ? settings.shortMin : settings.longMin;
  return {
    mode,
    running: false,
    paused: false,
    durationSec: min * 60,
    endsAt: 0,
    remainingSec: min * 60,
    startedAt: 0,
    taskId,
    notificationId: null,
  };
}

function seedTask(title: string, extra: Partial<Task> = {}): Task {
  return {
    id: uid(),
    title,
    notes: '',
    listId: 'inbox',
    priority: 4,
    dueDate: dayKey(),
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
    ...extra,
  };
}

export function createDefault(withSamples = true): AppData {
  const today = dayKey();
  return {
    version: 1,
    lists: [
      { id: 'inbox', name: 'Входящие', emoji: '📥', color: '#6C5CE7' },
      { id: 'work', name: 'Работа', emoji: '💼', color: '#3B82F6' },
      { id: 'personal', name: 'Личное', emoji: '🏠', color: '#10B981' },
    ],
    tasks: withSamples
      ? [
          seedTask('👋 Нажми на кружок слева, чтобы выполнить задачу', { priority: 1 }),
          seedTask('Попробуй быстрый ввод: «Позвонить маме завтра в\u00a019:00\u00a0!\u20601»', {
            priority: 2,
            notes: 'Даты: сегодня, завтра, в пятницу, 15.12, через 30 минут\nВремя: в 15:00, к 9, утром, вечером\nПриоритет: !1 … !4\nСписок: #работа\nПовтор: каждый день, по будням, каждую неделю',
          }),
          seedTask('Запусти фокус-сессию на 25 минут 🍅', { estimate: 1, listId: 'work' }),
          seedTask('Открой задачу, чтобы добавить подзадачи и напоминание', {
            dueDate: addDays(today, 1),
            subtasks: [
              { id: uid(), title: 'Подзадача 1', done: true },
              { id: uid(), title: 'Подзадача 2', done: false },
            ],
            listId: 'personal',
          }),
        ]
      : [],
    habits: [],
    sessions: [],
    xp: 0,
    freezes: 1,
    daily: {},
    counters: {
      tasksDone: 0,
      sessionsDone: 0,
      focusMin: 0,
      habitChecks: 0,
      importantDone: 0,
      earlyBird: 0,
      nightOwl: 0,
    },
    achievements: {},
    settings: DEFAULT_SETTINGS,
    timer: idleTimer('focus', DEFAULT_SETTINGS),
    focusCycle: 0,
  };
}

/* ───────────── Хранилище ───────────── */

let data: AppData = createDefault();
let hydrated = false;
const listeners = new Set<() => void>();
const hydrateWaiters: (() => void)[] = [];
let persistTimer: ReturnType<typeof setTimeout> | null = null;

export function getData(): AppData {
  return data;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  listeners.forEach((l) => l());
}

export function update(fn: (d: AppData) => Partial<AppData>): void {
  const patch = fn(data);
  if (!patch || Object.keys(patch).length === 0) return;
  data = { ...data, ...patch };
  emit();
  schedulePersist();
}

export function replaceData(next: AppData): void {
  data = next;
  emit();
  schedulePersist();
}

function schedulePersist() {
  if (!hydrated) return;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(flush, 250);
}

export async function flush(): Promise<void> {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  if (!hydrated) return;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Не удалось сохранить данные', e);
  }
}

function migrate(raw: Partial<AppData>): AppData {
  const def = createDefault(false);
  const settings = { ...def.settings, ...(raw.settings ?? {}) };
  return {
    ...def,
    ...raw,
    version: 1,
    settings,
    counters: { ...def.counters, ...(raw.counters ?? {}) },
    timer: { ...idleTimer('focus', settings), ...(raw.timer ?? {}) },
    lists: raw.lists?.length ? raw.lists : def.lists,
  };
}

export async function hydrate(): Promise<void> {
  if (hydrated) return;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    data = raw ? migrate(JSON.parse(raw)) : createDefault(true);
  } catch (e) {
    console.warn('Не удалось прочитать данные', e);
    data = createDefault(true);
  }
  hydrated = true;
  emit();
  void flush();
  hydrateWaiters.splice(0).forEach((w) => w());
}

export function whenHydrated(): Promise<void> {
  return hydrated ? Promise.resolve() : new Promise((r) => hydrateWaiters.push(r));
}

export function useData(): AppData {
  return useSyncExternalStore(subscribe, getData, getData);
}

const getHydrated = () => hydrated;
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, getHydrated, getHydrated);
}
