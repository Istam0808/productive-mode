import { useColorScheme } from 'react-native';
import type { Glyph } from './lib/icons';
import type { Priority } from './lib/types';

/*
 * Дизайн-система «Liquid».
 * Контент — на плотных светлых карточках, навигация и плавающие кнопки — на стекле (iOS 26 Liquid Glass).
 * Под шапкой каждого раздела — мягкое цветное «сияние», которое просвечивает сквозь стекло.
 */

const light = {
  dark: false,
  bg: '#F2F1F7',
  card: '#FFFFFF',
  cardAlt: '#ECEBF3',
  text: '#0E0E16',
  sub: '#5C5C70',
  faint: '#7D7D92',
  border: 'rgba(14,14,30,0.08)',
  primary: '#5B4CF0',
  primarySoft: '#ECEAFE',
  accent: '#B14CF0',
  onPrimary: '#FFFFFF',
  success: '#12A15A',
  successSoft: '#E0F6EA',
  danger: '#E5484D',
  dangerSoft: '#FDECEC',
  warning: '#E58A00',
  warningSoft: '#FFF2DB',
  info: '#2F74F0',
  infoSoft: '#E5EEFF',
  /** подложка стеклянных элементов там, где Liquid Glass недоступен (Android, iOS < 26) */
  glassFallback: 'rgba(255,255,255,0.86)',
  shadow: '#1B1640',
};

const dark: typeof light = {
  dark: true,
  bg: '#08080D',
  card: '#14141C',
  cardAlt: '#1F1F2A',
  text: '#F4F4F9',
  sub: '#A3A3B8',
  faint: '#7A7A90',
  border: 'rgba(255,255,255,0.08)',
  primary: '#8E82FF',
  primarySoft: '#221E48',
  accent: '#D37CFF',
  onPrimary: '#FFFFFF',
  success: '#3DD68C',
  successSoft: '#10291D',
  danger: '#FF6369',
  dangerSoft: '#3A1A1C',
  warning: '#FFB224',
  warningSoft: '#33270F',
  info: '#5EA2FF',
  infoSoft: '#142640',
  glassFallback: 'rgba(28,28,38,0.9)',
  shadow: '#000000',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Шрифт для крупных заголовков и цифр. Основной текст — системный (SF / Roboto). */
export const font = {
  display: 'Unbounded-Bold',
  displaySemi: 'Unbounded-SemiBold',
};

/** Шкала текста: одинаковые размеры на всех экранах. */
export const typeScale = {
  hero: { fontFamily: font.display, fontSize: 56, lineHeight: 60, letterSpacing: -2 },
  largeTitle: { fontFamily: font.display, fontSize: 30, lineHeight: 36, letterSpacing: -1 },
  title: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 26, letterSpacing: -0.4 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '700' as const, letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 21, fontWeight: '500' as const },
  callout: { fontSize: 14, lineHeight: 19, fontWeight: '500' as const },
  caption: { fontSize: 13, lineHeight: 17, fontWeight: '600' as const },
  eyebrow: { fontSize: 12, lineHeight: 15, fontWeight: '700' as const, letterSpacing: 1.3, textTransform: 'uppercase' as const },
};

/** Цвет «сияния» под шапкой у каждого раздела. */
export const AURORA = {
  today: ['#7C6CFF', '#FF7EB0', '#FFC56B'],
  week: ['#4F8BFF', '#7C6CFF', '#3FD8C8'],
  tasks: ['#7C6CFF', '#4F8BFF', '#D07CFF'],
  focus: ['#22D39A', '#3FA8FF', '#B6F25A'],
  habits: ['#FF8A3D', '#FF4F7B', '#FFC56B'],
  progress: ['#7C6CFF', '#B6F25A', '#3FD8C8'],
  settings: ['#7C6CFF', '#9AA4B8', '#4F8BFF'],
} as const;
export type AuroraName = keyof typeof AURORA;

export function priorityColor(t: Theme, p: Priority): string {
  return p === 1 ? t.danger : p === 2 ? t.warning : p === 3 ? t.info : t.faint;
}

export function prioritySoft(t: Theme, p: Priority): string {
  return p === 1 ? t.dangerSoft : p === 2 ? t.warningSoft : p === 3 ? t.infoSoft : t.cardAlt;
}

/** Матрица Эйзенхауэра. Подписи — ключи quad.N.title / quad.N.hint. */
export const QUADRANTS: { priority: Priority; icon: Glyph; color: string }[] = [
  { priority: 1, icon: 'fire', color: '#EF4444' },
  { priority: 2, icon: 'target', color: '#F59E0B' },
  { priority: 3, icon: 'lightning-bolt', color: '#3B82F6' },
  { priority: 4, icon: 'tray-full', color: '#94A3B8' },
];

export const PALETTE = ['#5B4CF0', '#2F74F0', '#12A15A', '#E58A00', '#E5484D', '#E0468F', '#0FA3A3', '#8B5CF6'];

/** Скругления: всё вложенное — концентрично внешнему (как в iOS 26). */
export const radius = { sm: 12, md: 16, lg: 24, xl: 30, pill: 999 };

/** Мягкая тень карточек. */
export function elevation(t: Theme) {
  return t.dark
    ? {}
    : { shadowColor: t.shadow, shadowOpacity: 0.06, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 2 };
}
