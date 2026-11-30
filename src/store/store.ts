import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { useSyncExternalStore } from 'react';
import { addDays, dayKey } from '@/lib/dates';
import { getLang, LANGS, pickLang, setLang, translate, tr, type Lang, type LangSetting, type Translate } from '@/lib/i18n';
import { toIcon } from '@/lib/icons';
import { uid } from '@/lib/id';
import { readStored } from '@/lib/stored';
import type { AppData, Habit, Settings, Task, TaskList, TimerState } from '@/lib/types';

const STORAGE_KEY = 'productive-mode/data/v1';

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  language: 'system',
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
      { id: 'inbox', name: tr('list.inbox'), icon: 'mail', color: '#6C5CE7' },
      { id: 'work', name: tr('list.work'), icon: 'travel', color: '#3B82F6' },
      { id: 'personal', name: tr('list.personal'), icon: 'heart', color: '#10B981' },
    ],
    tasks: withSamples
      ? [
          seedTask(tr('seed.1'), { priority: 1 }),
          seedTask(tr('seed.2'), { priority: 2, notes: tr('seed.2.notes') }),
          seedTask(tr('seed.3'), { estimate: 1, listId: 'work' }),
          seedTask(tr('seed.4'), {
            dueDate: addDays(today, 1),
            subtasks: [
              { id: uid(), title: tr('seed.sub1'), done: true },
              { id: uid(), title: tr('seed.sub2'), done: false },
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

/* ───────────── Язык ───────────── */

/** «Как в системе» → первый поддерживаемый язык из настроек устройства. */
export function resolveLang(setting: LangSetting | undefined): Lang {
  if (setting && setting !== 'system') return setting;
  try {
    return pickLang(getLocales().map((l) => l.languageCode));
  } catch {
    return 'en';
  }
}

const DEFAULT_LIST_IDS = ['inbox', 'work', 'personal'] as const;

/** Встроенные списки, которые пользователь не переименовывал, переводим вместе с интерфейсом. */
function relabelLists(lists: TaskList[], lang: Lang): TaskList[] {
  return lists.map((l) => {
    const id = DEFAULT_LIST_IDS.find((x) => x === l.id);
    if (!id) return l;
    const key = `list.${id}` as const;
    const isDefault = LANGS.some((x) => translate(x, key) === l.name);
    const name = translate(lang, key);
    return isDefault && l.name !== name ? { ...l, name } : l;
  });
}

/** Выставляет язык перед каждым обновлением интерфейса. */
function syncLang(next: AppData): AppData {
  const lang = resolveLang(next.settings.language);
  if (lang === getLang()) return next;
  setLang(lang);
  const lists = relabelLists(next.lists, lang);
  return lists.some((l, i) => l !== next.lists[i]) ? { ...next, lists } : next;
}

setLang(resolveLang('system'));

/* ───────────── Хранилище ───────────── */

let data: AppData = createDefault();
let hydrated = false;
const listeners = new Set<() => void>();
const hydrateWaiters: (() => void)[] = [];
let persistTimer: ReturnType<typeof setTimeout> | null = null;

/** Что пошло не так с хранилищем — интерфейс один раз предупредит об этом. */
export type StorageIssue = 'read' | 'corrupt' | 'write';
let storageIssue: StorageIssue | null = null;
/** Сохранённое прочитать не удалось: пока не перезапустят, ничего не пишем, чтобы не затереть его. */
let persistBlocked = false;

function reportIssue(issue: StorageIssue) {
  if (storageIssue) return;
  storageIssue = issue;
  emit();
}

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
  data = syncLang({ ...data, ...patch });
  emit();
  schedulePersist();
}

export function replaceData(next: AppData): void {
  data = syncLang(next);
  emit();
  schedulePersist();
}

function schedulePersist() {
  if (!hydrated || persistBlocked) return;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(flush, 250);
}

export async function flush(): Promise<void> {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  if (!hydrated || persistBlocked) return;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Не удалось сохранить данные', e);
    reportIssue('write');
  }
}

type Legacy<T> = T & { emoji?: string };

/** Демо-задачи первой версии были с эмодзи — меняем только эти точные заголовки. */
const LEGACY_SEED_TITLES: Record<string, string> = {
  '👋 Нажми на кружок слева, чтобы выполнить задачу': translate('ru', 'seed.1'),
  'Запусти фокус-сессию на 25 минут 🍅': translate('ru', 'seed.3'),
};

export function migrate(raw: Partial<AppData>): AppData {
  const def = createDefault(false);
  // до появления выбора языка приложение было только на русском
  const settings: Settings = { ...def.settings, language: raw.settings ? 'ru' : 'system', ...(raw.settings ?? {}) };
  const lists = (raw.lists?.length ? raw.lists : def.lists).map(({ emoji, ...l }: Legacy<TaskList>) => ({
    ...l,
    icon: toIcon(l.icon ?? emoji, 'folder'),
  }));
  const habits = (raw.habits ?? []).map(({ emoji, ...h }: Legacy<Habit>) => ({ ...h, icon: toIcon(h.icon ?? emoji, 'star') }));
  const sessions = (raw.sessions ?? []).map((x) => ({ ...x, tree: toIcon(x.tree, 'tree') }));
  const tasks = (raw.tasks ?? []).map((t) => (LEGACY_SEED_TITLES[t.title] ? { ...t, title: LEGACY_SEED_TITLES[t.title] } : t));
  return {
    ...def,
    ...raw,
    version: 1,
    settings,
    lists,
    habits,
    sessions,
    tasks,
    counters: { ...def.counters, ...(raw.counters ?? {}) },
    timer: { ...idleTimer('focus', settings), ...(raw.timer ?? {}) },
  };
}

export async function hydrate(): Promise<void> {
  if (hydrated) return;
  let raw: string | null = null;
  let readFailed = false;
  try {
    raw = await AsyncStorage.getItem(STORAGE_KEY);
  } catch (e) {
    console.warn('Не удалось прочитать данные', e);
    readFailed = true;
  }
  const stored = readFailed ? null : readStored(raw, migrate);
  if (stored?.kind === 'ok') {
    data = syncLang(stored.data);
  } else if (stored?.kind === 'empty') {
    data = syncLang(createDefault(true));
  } else {
    // Данные где-то есть, но прочитать их не вышло. Демо-задачами их не заменяем:
    // повреждённую строку откладываем в копию, а при сбое чтения не пишем вовсе.
    if (stored?.kind === 'corrupt') {
      console.warn('Сохранённые данные повреждены', stored.error);
      try {
        await AsyncStorage.setItem(`${STORAGE_KEY}/corrupt-${Date.now()}`, raw ?? '');
      } catch (e) {
        console.warn('Не удалось сохранить копию повреждённых данных', e);
        persistBlocked = true;
      }
    } else {
      persistBlocked = true;
    }
    // без копии повреждённое тоже не трогаем — для человека это та же «не удалось прочитать»
    storageIssue = persistBlocked ? 'read' : 'corrupt';
    data = syncLang(createDefault(false));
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

/** Язык системы мог поменяться, пока приложение было в фоне. */
export function refreshLang(): void {
  const before = getLang();
  data = syncLang(data);
  if (getLang() !== before) {
    emit();
    schedulePersist();
  }
}

/** Текущий язык; компонент перерисуется при его смене. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, getLang);
}

/** Перевод в компонентах: const tr = useT(); tr('btn.save') */
export function useT(): Translate {
  const lang = useLang();
  return (key, params) => translate(lang, key, params);
}

const getStorageIssue = () => storageIssue;
export function useStorageIssue(): StorageIssue | null {
  return useSyncExternalStore(subscribe, getStorageIssue, getStorageIssue);
}

const getHydrated = () => hydrated;
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, getHydrated, getHydrated);
}
