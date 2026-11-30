import { getLang, tr, type Lang } from './i18n.ts';
import type { DayKey } from './types.ts';

const pad = (n: number) => String(n).padStart(2, '0');

/** Русские названия месяцев — нужны и для разбора быстрого ввода. */
export const MONTHS_GEN = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

interface DateWords {
  /** месяц в форме «30 ноября» / «November 30» / «30-noyabr» */
  monthsGen: string[];
  weekdays: string[];
  weekdaysShort: string[];
}

const DATE_WORDS: Record<Lang, DateWords> = {
  ru: {
    monthsGen: MONTHS_GEN,
    weekdays: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'],
    weekdaysShort: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  },
  uz: {
    monthsGen: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
    weekdays: ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'],
    weekdaysShort: ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'],
  },
  en: {
    monthsGen: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  },
};

/** Название дня недели (0 — воскресенье) на текущем языке, с маленькой буквы для ru/uz. */
export function weekdayName(wd: number): string {
  return DATE_WORDS[getLang()].weekdays[wd];
}

export function weekdayShort(wd: number): string {
  return DATE_WORDS[getLang()].weekdaysShort[wd];
}

/** «30 ноября» · «November 30» · «30-noyabr» */
export function dayMonth(day: number, month: number): string {
  const lang = getLang();
  const m = DATE_WORDS[lang].monthsGen[month];
  if (lang === 'en') return `${m} ${day}`;
  if (lang === 'uz') return `${day}-${m}`;
  return `${day} ${m}`;
}

/** «30 ноября – 6 декабря», «1 – 7 декабря» (и аналоги на других языках). */
export function formatRange(a: Date, b: Date): string {
  const lang = getLang();
  if (a.getTime() === b.getTime()) return dayMonth(a.getDate(), a.getMonth());
  if (a.getMonth() === b.getMonth()) {
    const m = DATE_WORDS[lang].monthsGen[b.getMonth()];
    if (lang === 'en') return `${m} ${a.getDate()} – ${b.getDate()}`;
    if (lang === 'uz') return `${a.getDate()}–${b.getDate()}-${m}`;
    return `${a.getDate()} – ${b.getDate()} ${m}`;
  }
  return `${dayMonth(a.getDate(), a.getMonth())} – ${dayMonth(b.getDate(), b.getMonth())}`;
}

/** порядок дней недели в UI: с понедельника */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function dayKey(d: Date = new Date()): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: DayKey, n: number): DayKey {
  const d = parseDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export function addMonths(key: DayKey, n: number): DayKey {
  const d = parseDay(key);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return dayKey(d);
}

/** a − b в днях */
export function diffDays(a: DayKey, b: DayKey): number {
  return Math.round((parseDay(a).getTime() - parseDay(b).getTime()) / 86_400_000);
}

export function weekday(key: DayKey): number {
  return parseDay(key).getDay();
}

export function combine(key: DayKey, time: string | null): Date {
  const d = parseDay(key);
  if (time) {
    const [h, m] = time.split(':').map(Number);
    d.setHours(h, m, 0, 0);
  }
  return d;
}

export function timeOf(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function makeTime(h: number, m: number): string {
  return `${pad(h)}:${pad(m)}`;
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Сегодня / Завтра / Пятница / 15 декабря */
export function formatDayLabel(key: DayKey, today: DayKey = dayKey()): string {
  const diff = diffDays(key, today);
  if (diff === 0) return tr('date.today');
  if (diff === 1) return tr('date.tomorrow');
  if (diff === -1) return tr('date.yesterday');
  if (diff > 1 && diff < 7) return capitalize(weekdayName(weekday(key)));
  const d = parseDay(key);
  const sameYear = d.getFullYear() === parseDay(today).getFullYear();
  return `${dayMonth(d.getDate(), d.getMonth())}${sameYear ? '' : ` ${d.getFullYear()}`}`;
}

/** Понедельник, 30 ноября */
export function formatLongDate(d: Date = new Date()): string {
  return `${capitalize(weekdayName(d.getDay()))}, ${dayMonth(d.getDate(), d.getMonth())}`;
}

export function formatMinutes(min: number): string {
  if (min < 60) return tr('date.min', { n: min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? tr('date.hoursMin', { h, m }) : tr('date.hours', { h });
}

export function greeting(d: Date = new Date()): string {
  const h = d.getHours();
  if (h < 5) return tr('greet.night');
  if (h < 12) return tr('greet.morning');
  if (h < 18) return tr('greet.day');
  return tr('greet.evening');
}
