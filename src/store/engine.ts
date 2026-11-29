import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect, useReducer } from 'react';
import { AppState } from 'react-native';
import { showToast } from '@/components/Toast';
import { dayKey } from '@/lib/dates';
import {
  ACTION_DONE,
  ACTION_HABIT_DONE,
  ACTION_SNOOZE,
  requestPermission,
  requestSync,
  setupNotifications,
  type NotificationKind,
} from '@/lib/notifications';
import { checkAchievements, completeTimer, snoozeTask, toggleHabit, toggleTask } from './actions';
import { flush, getData, subscribe } from './store';

interface NotificationData {
  kind?: NotificationKind;
  taskId?: string;
  habitId?: string;
  day?: string;
  digest?: 'morning' | 'evening';
}

function go(href: Href) {
  setTimeout(() => {
    try {
      router.navigate(href);
    } catch (e) {
      console.warn(e);
    }
  }, 400);
}

const handled = new Set<string>();

function handleResponse(r: Notifications.NotificationResponse) {
  const n = r.notification;
  const key = `${n.request.identifier}|${r.actionIdentifier}|${n.date}`;
  if (handled.has(key)) return;
  handled.add(key);
  Notifications.clearLastNotificationResponse();

  const data = (n.request.content.data ?? {}) as NotificationData;
  const d = getData();
  switch (data.kind) {
    case 'task':
    case 'snooze':
    case 'test': {
      const task = data.taskId ? d.tasks.find((t) => t.id === data.taskId) : undefined;
      if (r.actionIdentifier === ACTION_DONE) {
        if (task && !task.done) toggleTask(task.id);
        else if (data.kind === 'test') showToast('Кнопки в уведомлениях работают!', '✅');
      } else if (r.actionIdentifier === ACTION_SNOOZE) {
        if (task) void snoozeTask(task.id, 10);
        else showToast('Так работает «Отложить»', '⏰');
      } else if (task) {
        go(`/task/${task.id}`);
      }
      break;
    }
    case 'habit': {
      const h = d.habits.find((x) => x.id === data.habitId);
      const day = data.day ?? dayKey();
      if (r.actionIdentifier === ACTION_HABIT_DONE) {
        if (h && !h.log[day]) toggleHabit(h.id, day);
      } else {
        go('/habits');
      }
      break;
    }
    case 'focus':
      go('/focus');
      break;
    case 'digest':
      go(data.digest === 'evening' ? '/progress' : '/');
      break;
  }
}

/** Фоновая «механика» приложения: уведомления, таймер, автосохранение. */
export function useAppEngine(ready: boolean) {
  useEffect(() => {
    if (!ready) return;

    void (async () => {
      try {
        await setupNotifications();
        await requestPermission();
      } catch (e) {
        console.warn(e);
      }
      requestSync(getData(), true);
    })();

    let syncTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribe(() => {
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(() => requestSync(getData()), 600);
    });

    const tick = () => {
      const t = getData().timer;
      if (t.running && t.endsAt <= Date.now()) completeTimer();
    };
    tick();
    const interval = setInterval(tick, 1000);

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        tick();
        requestSync(getData(), true);
        checkAchievements();
      } else if (state === 'background') {
        void flush();
      }
    });

    const last = Notifications.getLastNotificationResponse();
    if (last) handleResponse(last);
    const responses = Notifications.addNotificationResponseReceivedListener(handleResponse);

    return () => {
      unsubscribe();
      if (syncTimer) clearTimeout(syncTimer);
      clearInterval(interval);
      appState.remove();
      responses.remove();
    };
  }, [ready]);
}

/** Текущее время, обновляемое раз в interval мс (только когда active). */
export function useNow(active: boolean, interval = 1000): number {
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(force, interval);
    return () => clearInterval(id);
  }, [active, interval]);
  return Date.now();
}
