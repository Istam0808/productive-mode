import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { addDays, combine, dayKey, formatMinutes } from './dates';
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

let setupDone = false;

export async function setupNotifications(): Promise<void> {
  if (setupDone) return;
  setupDone = true;
  if (Platform.OS === 'android') {
    const common = { vibrationPattern: [0, 250, 200, 250], lightColor: '#6C5CE7' };
    await Notifications.setNotificationChannelAsync('tasks', {
      name: 'Напоминания о задачах',
      importance: Notifications.AndroidImportance.HIGH,
      ...common,
    });
    await Notifications.setNotificationChannelAsync('habits', {
      name: 'Привычки',
      importance: Notifications.AndroidImportance.HIGH,
      ...common,
    });
    await Notifications.setNotificationChannelAsync('focus', {
      name: 'Фокус-таймер',
      importance: Notifications.AndroidImportance.MAX,
      ...common,
    });
    await Notifications.setNotificationChannelAsync('digest', {
      name: 'План и итоги дня',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY_TASK, [
    { identifier: ACTION_DONE, buttonTitle: '✅ Готово', options: { opensAppToForeground: true } },
    { identifier: ACTION_SNOOZE, buttonTitle: '⏰ Через 10 мин', options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync(CATEGORY_HABIT, [
    { identifier: ACTION_HABIT_DONE, buttonTitle: '✅ Выполнено', options: { opensAppToForeground: true } },
  ]);
}

export interface PermissionInfo {
  granted: boolean;
  canAskAgain: boolean;
}

export async function getPermission(): Promise<PermissionInfo> {
  const p = await Notifications.getPermissionsAsync();
  const provisional = p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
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
  if (min === 0) return 'Пора начинать';
  if (min >= 1440) return `Завтра в это время`;
  return `Через ${formatMinutes(min)}`;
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
      list && list.id !== 'inbox' ? `${list.emoji} ${list.name}` : null,
      t.subtasks.length ? `${t.subtasks.filter((s) => s.done).length}/${t.subtasks.length} подзадач` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    out.push({
      at,
      channelId: 'tasks',
      content: {
        title: `⏰ ${t.title}`,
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
          title: `${h.emoji} ${h.name}`,
          body: streak > 0 ? `Серия: ${streak} 🔥 Не прерывай цепочку!` : 'Время для привычки. Маленький шаг каждый день 💪',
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
    .map((h) => `${h.id}|${h.name}|${h.emoji}|${h.days.join('')}|${h.reminderTime}|${h.archived}|${Object.keys(h.log).filter((k) => k >= today).join(',')}`)
    .join(';');
  const s = d.settings;
  return [today, tasks, habits, s.morningEnabled, s.morningTime, s.eveningEnabled, s.eveningTime].join('#');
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
    await daily(s.morningTime, '☀️ План на день', 'Выбери 3 главные задачи на сегодня и начни с самой важной', 'morning');
    kept++;
  }
  if (s.eveningEnabled) {
    await daily(s.eveningTime, '🌙 Итоги дня', 'Отметь сделанное, перенеси оставшееся и закрой привычки', 'evening');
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
              title: '🌳 Фокус-сессия завершена!',
              body: taskTitle ? `«${taskTitle}» — отличная работа. Время для перерыва.` : 'Отличная работа! Время для перерыва.',
              sound: 'default',
              data: { kind: 'focus' },
            }
          : {
              title: '⏰ Перерыв окончен',
              body: 'Возвращайся к делу — следующий помидор ждёт 🍅',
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
      title: `⏰ ${title}`,
      body: 'Отложенное напоминание',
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
      title: '🔔 Уведомления работают!',
      body: 'Так будут выглядеть напоминания о задачах. Нажми «Готово» прямо из уведомления.',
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
