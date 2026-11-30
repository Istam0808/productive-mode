import { STRINGS, type StringKey } from './locales/index.ts';
import type { Entry, Lang, Plural } from './locales/types.ts';

export type { Lang, StringKey };
export const LANGS: Lang[] = ['ru', 'uz', 'en'];
export type LangSetting = Lang | 'system';

/**
 * Переводы без зависимостей от React: работают и в чистой логике (даты, уведомления),
 * и в тестах. Текущий язык выставляет хранилище перед каждым обновлением интерфейса.
 */
let current: Lang = 'ru';

export function setLang(lang: Lang): void {
  current = lang;
}

export function getLang(): Lang {
  return current;
}

/** Язык устройства → один из поддерживаемых (иначе английский). */
export function pickLang(codes: (string | null | undefined)[]): Lang {
  for (const c of codes) {
    const code = (c ?? '').toLowerCase().slice(0, 2);
    if (code === 'ru' || code === 'uz' || code === 'en') return code;
  }
  return 'en';
}

function pluralForm(lang: Lang, p: Plural, n: number): string {
  if (lang === 'ru') {
    const a = Math.abs(n) % 100;
    const b = a % 10;
    if (a > 10 && a < 20) return p.many ?? p.other ?? p.one;
    if (b > 1 && b < 5) return p.few ?? p.other ?? p.one;
    if (b === 1) return p.one;
    return p.many ?? p.other ?? p.one;
  }
  if (lang === 'en') return Math.abs(n) === 1 ? p.one : (p.other ?? p.one);
  return p.other ?? p.one;
}

export type Params = Record<string, string | number>;
export type Translate = (key: StringKey, params?: Params) => string;

/** Подставляет {параметры}; для форм по числу берёт params.count. */
export function translate(lang: Lang, key: StringKey, params?: Params): string {
  const entry = STRINGS[key] as Entry | undefined;
  if (!entry) return key;
  const value = entry[lang] ?? entry.ru;
  const s = typeof value === 'string' ? value : pluralForm(lang, value, Number(params?.count ?? 0));
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

/** Перевод на текущий язык (для кода вне компонентов). В компонентах — хук useT. */
export function tr(key: StringKey, params?: Params): string {
  return translate(current, key, params);
}
