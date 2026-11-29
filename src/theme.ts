import { useColorScheme } from 'react-native';
import type { Priority } from './lib/types';

const light = {
  dark: false,
  bg: '#F5F5FA',
  card: '#FFFFFF',
  cardAlt: '#EFEFF6',
  text: '#15151C',
  sub: '#6B6B7E',
  faint: '#A3A3B5',
  border: '#E4E4EE',
  primary: '#6C5CE7',
  primarySoft: '#EDEAFF',
  onPrimary: '#FFFFFF',
  success: '#1FAF6B',
  successSoft: '#E1F6EB',
  danger: '#E5484D',
  dangerSoft: '#FDECEC',
  warning: '#F59E0B',
  warningSoft: '#FEF3DC',
  info: '#3B82F6',
  infoSoft: '#E6F0FF',
};

const dark: typeof light = {
  dark: true,
  bg: '#0D0D12',
  card: '#18181F',
  cardAlt: '#23232D',
  text: '#F3F3F8',
  sub: '#9C9CB0',
  faint: '#5E5E70',
  border: '#2A2A35',
  primary: '#8B7DFF',
  primarySoft: '#2A2550',
  onPrimary: '#FFFFFF',
  success: '#34C982',
  successSoft: '#123024',
  danger: '#FF6369',
  dangerSoft: '#3A1A1C',
  warning: '#FBBF24',
  warningSoft: '#3A2E12',
  info: '#60A5FA',
  infoSoft: '#16263F',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export function priorityColor(t: Theme, p: Priority): string {
  return p === 1 ? t.danger : p === 2 ? t.warning : p === 3 ? t.info : t.faint;
}

export const QUADRANTS: { priority: Priority; title: string; hint: string; emoji: string }[] = [
  { priority: 1, title: 'Срочно и важно', hint: 'Сделать сейчас', emoji: '🔥' },
  { priority: 2, title: 'Важно, не срочно', hint: 'Запланировать', emoji: '🎯' },
  { priority: 3, title: 'Срочно, не важно', hint: 'Сделать быстро', emoji: '⚡' },
  { priority: 4, title: 'Не срочно, не важно', hint: 'Отложить', emoji: '🧺' },
];

export const PRIORITY_LABEL: Record<Priority, string> = {
  1: 'Срочно и важно',
  2: 'Важно',
  3: 'Срочно',
  4: 'Без приоритета',
};

export const PALETTE = ['#6C5CE7', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#14B8A6', '#8B5CF6'];

export const radius = { sm: 10, md: 14, lg: 20, xl: 28 };
