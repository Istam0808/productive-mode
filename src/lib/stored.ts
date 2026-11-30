/** Что нашлось в хранилище при запуске. */
export type Stored<T> =
  | { kind: 'empty' } // первый запуск: можно показать демо-задачи
  | { kind: 'ok'; data: T }
  | { kind: 'corrupt'; error: unknown }; // данные есть, но прочитать их не вышло — их нельзя затирать

/** Разбирает сохранённую строку; любая ошибка разбора или миграции — «повреждено», а не «пусто». */
export function readStored<T>(raw: string | null, migrate: (value: never) => T): Stored<T> {
  if (raw === null) return { kind: 'empty' };
  try {
    return { kind: 'ok', data: migrate(JSON.parse(raw) as never) };
  } catch (error) {
    return { kind: 'corrupt', error };
  }
}
