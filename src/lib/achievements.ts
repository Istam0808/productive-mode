import { dayKey } from './dates';
import { habitStreak, levelInfo } from './logic';
import { tr } from './i18n';
import type { Glyph } from './icons';
import type { AppData } from './types';

type AchievementId =
  | 'first_task' | 'tasks_10' | 'tasks_50' | 'tasks_100' | 'focus_1' | 'focus_10' | 'focus_50' | 'deep_work'
  | 'streak_7' | 'streak_30' | 'early_bird' | 'night_owl' | 'strategist' | 'clean_day' | 'level_5' | 'level_10';

export interface Achievement {
  id: AchievementId;
  icon: Glyph;
  color: string;
  check: (d: AppData) => boolean;
}

export const achievementTitle = (a: Achievement) => tr(`ach.${a.id}.title`);
export const achievementDesc = (a: Achievement) => tr(`ach.${a.id}.desc`);

const maxStreak = (d: AppData) => {
  const today = dayKey();
  return d.habits.reduce((m, h) => Math.max(m, habitStreak(h, today)), 0);
};

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_task', icon: 'target', color: '#F43F5E', check: (d) => d.counters.tasksDone >= 1 },
  { id: 'tasks_10', icon: 'check-decagram', color: '#10B981', check: (d) => d.counters.tasksDone >= 10 },
  { id: 'tasks_50', icon: 'rocket', color: '#6366F1', check: (d) => d.counters.tasksDone >= 50 },
  { id: 'tasks_100', icon: 'trophy', color: '#F59E0B', check: (d) => d.counters.tasksDone >= 100 },
  { id: 'focus_1', icon: 'sprout', color: '#22C55E', check: (d) => d.counters.sessionsDone >= 1 },
  { id: 'focus_10', icon: 'tree', color: '#16A34A', check: (d) => d.counters.sessionsDone >= 10 },
  { id: 'focus_50', icon: 'pine-tree', color: '#0D9488', check: (d) => d.counters.sessionsDone >= 50 },
  {
    id: 'deep_work',
    icon: 'brain',
    color: '#EC4899',
    check: (d) => (d.daily[dayKey()]?.sessions ?? 0) >= 4,
  },
  { id: 'streak_7', icon: 'fire', color: '#F97316', check: (d) => maxStreak(d) >= 7 },
  { id: 'streak_30', icon: 'diamond-stone', color: '#06B6D4', check: (d) => maxStreak(d) >= 30 },
  { id: 'early_bird', icon: 'bird', color: '#0EA5E9', check: (d) => d.counters.earlyBird >= 1 },
  { id: 'night_owl', icon: 'owl', color: '#7C3AED', check: (d) => d.counters.nightOwl >= 1 },
  {
    id: 'strategist',
    icon: 'compass',
    color: '#3B82F6',
    check: (d) => d.counters.importantDone >= 5,
  },
  {
    id: 'clean_day',
    icon: 'yoga',
    color: '#14B8A6',
    check: (d) => {
      const today = dayKey();
      const left = d.tasks.some((t) => !t.done && t.dueDate !== null && t.dueDate <= today);
      return !left && (d.daily[today]?.tasks ?? 0) >= 3;
    },
  },
  { id: 'level_5', icon: 'star', color: '#EAB308', check: (d) => levelInfo(d.xp).level >= 5 },
  { id: 'level_10', icon: 'crown', color: '#D946EF', check: (d) => levelInfo(d.xp).level >= 10 },
];

type TipN = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export const TIP_COUNT = 12;

/** Совет дня по номеру (циклически). */
export function tipAt(i: number): { title: string; text: string } {
  const n = ((((i % TIP_COUNT) + TIP_COUNT) % TIP_COUNT) + 1) as TipN;
  return { title: tr(`tip.${n}.title`), text: tr(`tip.${n}.text`) };
}
