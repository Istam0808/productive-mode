import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';
import { addDays, combine, dayKey, formatMinutes } from './dates';
import { getLang, tr } from './i18n';
import { habitStreak, isScheduled } from './logic';
import type { AppData, TimerMode } from './types';

/**
 * Все уведомления локальные: приложение само планирует их на устройстве,
 * сервер и интернет не нужны.
 */

export type NotificationKind = 'task' | 'snooze' | 'habit' | 'digest' | 'focus' | 'test';

const IOS_LIMIT = 60; // iOS хранит не больше 64 запланированных уведомлений
const HABIT_HORIZON_DAYS = 7;

export const CATEGORY_TASK = 'task_reminder';
export const CATEGORY_HABIT = 'habit_reminder';
export const ACTION_DONE = 'done';
export const ACTION_SNOOZE = 'snooze';
export const ACTION_HABIT_DONE = 'habit_done';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let setupLang = '';

/** Каналы Android и кнопки в уведомлениях. Перерегистрируем при смене языка. */
export async function setupNotifications(): Promise<void> {
  if (setupLang === getLang()) return;
  setupLang = getLang();
  if (Platform.OS === 'android') {
    const common = { vibrationPattern: [0, 250, 200, 250], lightColor: '#6C5CE7' };
    await Notifications.setNotificationChannelAsync('tasks', {
      name: tr('notif.ch.tasks'),
      importance: AndroidImportance.HIGH,
      ...common,
    });
    await Notifications.setNotificationChannelAsync('habits', {
      name: tr('notif.ch.habits'),
      importance: AndroidImportance.HIGH,
      ...common,
    });
    await Notifications.setNotificationChannelAsync('focus', {
      name: tr('notif.ch.focus'),
      importance: AndroidImportance.MAX,
      ...common,
    });
    await Notifications.setNotificationChannelAsync('digest', {
      name: tr('notif.ch.digest'),
      importance: AndroidImportance.DEFAULT,
    });
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY_TASK, [
    { identifier: ACTION_DONE, buttonTitle: tr('notif.act.done'), options: { opensAppToForeground: true } },
    { identifier: ACTION_SNOOZE, buttonTitle: tr('notif.act.snooze'), options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync(CATEGORY_HABIT, [
    { identifier: ACTION_HABIT_DONE, buttonTitle: tr('notif.act.habitDone'), options: { opensAppToForeground: true } },
  ]);
}

export interface PermissionInfo {
  granted: boolean;
  canAskAgain: boolean;
}

export async function getPermission(): Promise<PermissionInfo> {
  const p = await Notifications.getPermissionsAsync();
  const provisional = p.ios?.status === IosAuthorizationStatus.PROVISIONAL;
  return { granted: p.granted || provisional, canAskAgain: p.canAskAgain };
}

export async function requestPermission(): Promise<boolean> {
  const cur = await getPermission();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return res.granted;
}

/** Android 12+: точные будильники, чтобы напоминания приходили минута в минуту */
export async function getExactAlarmGranted(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted;
  } catch {
    return true;
  }
}

export async function requestExactAlarm(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/* ───────────── Планирование ───────────── */

interface Planned {
  at: number;
  channelId: string;
  content: Notifications.NotificationContentInput;
}

function reminderLabel(min: number): string {
  if (min === 0) return tr('notif.startNow');
  if (min >= 1440) return tr('notif.tomorrowSameTime');
  return tr('notif.in', { time: formatMinutes(min) });
}

export function planNotifications(d: AppData, now = Date.now()): Planned[] {
  const out: Planned[] = [];
  const today = dayKey(new Date(now));
  const listName = (id: string) => d.lists.find((l) => l.id === id);

  for (const t of d.tasks) {
    if (t.done || !t.dueDate || !t.dueTime || t.reminder === null) continue;
    const at = combine(t.dueDate, t.dueTime).getTime() - t.reminder * 60_000;
    if (at <= now + 2000) continue;
    const list = listName(t.listId);
    const body = [
      `${reminderLabel(t.reminder)} · ${t.dueTime}`,
      list && list.id !== 'inbox' ? list.name : null,
      t.subtasks.length ? tr('count.subtasks', { done: t.subtasks.filter((s) => s.done).length, count: t.subtasks.length }) : null,
    ]
      .filter(Boolean)
      .join(' · ');
    out.push({
      at,
      channelId: 'tasks',
      content: {
        title: t.title,
        body,
        sound: 'default',
        categoryIdentifier: CATEGORY_TASK,
        data: { kind: 'task', taskId: t.id },
      },
    });
  }

  for (const h of d.habits) {
    if (h.archived || !h.reminderTime) continue;
    const streak = habitStreak(h, today);
    for (let i = 0; i < HABIT_HORIZON_DAYS; i++) {
      const key = addDays(today, i);
      if (!isScheduled(h, key) || h.log[key]) continue;
      const at = combine(key, h.reminderTime).getTime();
      if (at <= now + 2000) continue;
      out.push({
        at,
        channelId: 'habits',
        content: {
          title: h.name,
          body: streak > 0 ? tr('notif.habitStreak', { n: streak }) : tr('notif.habitStart'),
          sound: 'default',
          categoryIdentifier: CATEGORY_HABIT,
          data: { kind: 'habit', habitId: h.id, day: key },
        },
      });
    }
  }

  return out.sort((a, b) => a.at - b.at);
}

/** Отпечаток данных, от которых зависят уведомления, чтобы не перепланировать без нужды. */
function signature(d: AppData): string {
  const today = dayKey();
  const tasks = d.tasks
    .filter((t) => !t.done && t.dueTime && t.reminder !== null)
    .map((t) => `${t.id}|${t.title}|${t.dueDate}|${t.dueTime}|${t.reminder}|${t.listId}|${t.subtasks.length}`)
    .join(';');
  const habits = d.habits
    .map((h) => `${h.id}|${h.name}|${h.days.join('')}|${h.reminderTime}|${h.archived}|${Object.keys(h.log).filter((k) => k >= today).join(',')}`)
    .join(';');
  const s = d.settings;
  return [getLang(), today, tasks, habits, s.morningEnabled, s.morningTime, s.eveningEnabled, s.eveningTime].join('#');
}

let chain: Promise<void> = Promise.resolve();
let lastSignature = '';

export function requestSync(d: AppData, force = false): void {
  const sig = signature(d);
  if (!force && sig === lastSignature) return;
  lastSignature = sig;
  chain = chain.then(() => doSync(d)).catch((e) => console.warn('Синхронизация уведомлений не удалась', e));
}

async function doSync(d: AppData): Promise<void> {
  const perm = await getPermission();
  if (!perm.granted) {
    lastSignature = ''; // перепланируем, когда разрешение появится
    return;
  }
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  let kept = 0;
  const toCancel: string[] = [];
  for (const n of scheduled) {
    const data = (n.content.data ?? {}) as { kind?: NotificationKind; taskId?: string };
    if (data.kind === 'task' || data.kind === 'habit' || data.kind === 'digest') {
      toCancel.push(n.identifier);
    } else if (data.kind === 'snooze') {
      const t = d.tasks.find((x) => x.id === data.taskId);
      if (!t || t.done) toCancel.push(n.identifier);
      else kept++;
    } else {
      kept++;
    }
  }
  await Promise.all(toCancel.map((id) => Notifications.cancelScheduledNotificationAsync(id)));

  const s = d.settings;
  const daily = async (time: string, title: string, body: string, kind: string) => {
    const [hour, minute] = time.split(':').map(Number);
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: 'default', data: { kind: 'digest', digest: kind } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: 'digest' },
    });
  };
  if (s.morningEnabled) {
    await daily(s.morningTime, tr('notif.morning.title'), tr('notif.morning.body'), 'morning');
    kept++;
  }
  if (s.eveningEnabled) {
    await daily(s.eveningTime, tr('notif.evening.title'), tr('notif.evening.body'), 'evening');
    kept++;
  }

  const budget = Math.max(0, IOS_LIMIT - kept);
  const plan = planNotifications(d).slice(0, budget);
  for (const p of plan) {
    await Notifications.scheduleNotificationAsync({
      content: p.content,
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: p.channelId },
    });
  }
}

/* ───────────── Разовые уведомления ───────────── */

export async function scheduleFocusEnd(endsAt: number, mode: TimerMode, taskTitle?: string): Promise<string | null> {
  try {
    const perm = await getPermission();
    if (!perm.granted) return null;
    return await Notifications.scheduleNotificationAsync({
      content:
        mode === 'focus'
          ? {
              title: tr('notif.focusDone.title'),
              body: taskTitle ? tr('notif.focusDone.bodyTask', { task: taskTitle }) : tr('notif.focusDone.body'),
              sound: 'default',
              data: { kind: 'focus' },
            }
          : {
              title: tr('notif.breakDone.title'),
              body: tr('notif.breakDone.body'),
              sound: 'default',
              data: { kind: 'focus' },
            },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endsAt, channelId: 'focus' },
    });
  } catch (e) {
    console.warn(e);
    return null;
  }
}

export async function cancelNotification(id: string | null): Promise<void> {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // уже доставлено или отменено
  }
}

export async function scheduleSnooze(taskId: string, title: string, minutes: number): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body: tr('notif.snoozed'),
      sound: 'default',
      categoryIdentifier: CATEGORY_TASK,
      data: { kind: 'snooze', taskId },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: minutes * 60, channelId: 'tasks' },
  });
}

export async function sendTestNotification(): Promise<boolean> {
  const ok = await requestPermission();
  if (!ok) return false;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: tr('notif.test.title'),
      body: tr('notif.test.body'),
      sound: 'default',
      categoryIdentifier: CATEGORY_TASK,
      data: { kind: 'test' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: 'tasks' },
  });
  return true;
}

export async function scheduledCount(): Promise<number> {
  try {
    return (await Notifications.getAllScheduledNotificationsAsync()).length;
  } catch {
    return 0;
  }
}

export async function cancelAll(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  lastSignature = '';
}
