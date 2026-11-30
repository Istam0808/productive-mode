export type Lang = 'ru' | 'uz' | 'en';

/** Формы для чисел: ru — one/few/many, en — one/other, uz — одна форма (other). */
export interface Plural {
  one: string;
  few?: string;
  many?: string;
  other?: string;
}

/** Одна строка интерфейса сразу на всех языках — так перевод нельзя забыть. */
export type Entry = Record<Lang, string | Plural>;
