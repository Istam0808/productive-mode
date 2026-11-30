import * as Haptics from 'expo-haptics';
import { getData } from '@/store/store';

const enabled = () => getData().settings.haptics;

export function tap(): void {
  if (enabled()) Haptics.selectionAsync().catch(() => {});
}

export function impact(): void {
  if (enabled()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

export function success(): void {
  if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function warning(): void {
  if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}
