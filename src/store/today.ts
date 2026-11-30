import { useSyncExternalStore } from 'react';
import { AppState, type NativeEventSubscription } from 'react-native';
import { dayKey } from '@/lib/dates';
import type { DayKey } from '@/lib/types';

/*
 * «Сегодня» для экранов. Если считать dayKey() прямо при отрисовке, после полуночи экран,
 * который не перерисовывался, продолжает показывать вчера. Здесь день перепроверяется в полночь
 * и при каждом возврате приложения из фона, и все подписанные экраны перерисовываются.
 */

let today = dayKey();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;
let appState: NativeEventSubscription | null = null;

function check() {
  const now = dayKey();
  if (now === today) return;
  today = now;
  listeners.forEach((l) => l());
}

function schedule() {
  if (timer) clearTimeout(timer);
  const midnight = new Date();
  midnight.setHours(24, 0, 1, 0);
  // долгий таймер может «уплыть», пока устройство спит, — на всякий случай проверяем и раз в час
  const ms = Math.min(Math.max(midnight.getTime() - Date.now(), 1000), 3_600_000);
  timer = setTimeout(() => {
    check();
    schedule();
  }, ms);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    check();
    schedule();
    appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      check();
      schedule();
    });
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    if (timer) clearTimeout(timer);
    timer = null;
    appState?.remove();
    appState = null;
  };
}

const getToday = () => today;

/** Текущий день (YYYY-MM-DD); компонент перерисуется, когда наступит следующий. */
export function useToday(): DayKey {
  return useSyncExternalStore(subscribe, getToday, getToday);
}
