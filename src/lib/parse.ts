import { addDays, addMonths, dayKey, formatDayLabel, makeTime, MONTHS_GEN, timeOf, weekday } from './dates.ts';
import type { DayKey, Priority, Repeat } from './types.ts';

/**
 * Быстрый ввод задач на естественном языке (как в Todoist):
 *   «Позвонить маме завтра в 19:00 !1 #личное каждую неделю»
 */
export interface ParsedTask {
  title: string;
  dueDate: DayKey | null;
  dueTime: string | null;
  priority: Priority | null;
  listName: string | null;
  repeat: Repeat | null;
  chips: string[];
}

const S = '(?:^|\\s)'; // начало слова (\b не работает с кириллицей)
const E = '(?=\\s|$|[,.!?;])'; // конец слова

const WEEKDAY_WORDS: [RegExp, number][] = [
  [/^(понедельник|пн)$/, 1],
  [/^(вторник|вт)$/, 2],
  [/^(среду|среда|ср)$/, 3],
  [/^(четверг|чт)$/, 4],
  [/^(пятницу|пятница|пт)$/, 5],
  [/^(субботу|суббота|сб)$/, 6],
  [/^(воскресенье|вс)$/, 0],
];

export const REPEAT_LABEL: Record<Repeat, string> = {
  none: 'Не повторять',
  daily: 'Каждый день',
  weekdays: 'По будням',
  weekly: 'Каждую неделю',
  monthly: 'Каждый месяц',
};

export function parseQuickAdd(input: string, now: Date = new Date()): ParsedTask {
  let rest = ` ${input} `;
  const today = dayKey(now);
  let dueDate: DayKey | null = null;
  let dueTime: string | null = null;
  let priority: Priority | null = null;
  let listName: string | null = null;
  let repeat: Repeat | null = null;

  const take = (re: RegExp, fn: (m: RegExpMatchArray) => boolean | void): boolean => {
    const m = rest.match(re);
    if (!m || m.index === undefined) return false;
    if (fn(m) === false) return false;
    rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`;
    return true;
  };

  // Повтор
  const repeats: [string, Repeat][] = [
    ['каждый день|ежедневно', 'daily'],
    ['по будням|каждый будний день', 'weekdays'],
    ['каждую неделю|еженедельно|раз в неделю', 'weekly'],
    ['каждый месяц|ежемесячно|раз в месяц', 'monthly'],
  ];
  for (const [words, r] of repeats) {
    if (take(new RegExp(`${S}(${words})${E}`, 'iu'), () => { repeat = r; })) break;
  }

  // Приоритет: !1..!4, p1..p4, !!!, !!, !
  take(new RegExp(`${S}(?:!|p|р)([1-4])${E}`, 'iu'), (m) => { priority = Number(m[1]) as Priority; });
  if (!priority) {
    take(/(?:^|\s)(!{1,3})(?=\s|$)/, (m) => { priority = (4 - m[1].length) as Priority; });
  }

  // Список: #работа
  take(/(?:^|\s)#([\p{L}\p{N}_-]+)/u, (m) => { listName = m[1]; });

  // Относительное время: через 30 минут / через 2 часа / через час
  take(new RegExp(`${S}через\\s+(\\d+\\s+)?(минуту|минуты|минут|мин|час|часа|часов)${E}`, 'iu'), (m) => {
    const n = m[1] ? Number(m[1]) : 1;
    const isHour = /^ч/i.test(m[2]);
    const d = new Date(now.getTime() + n * (isHour ? 60 : 1) * 60_000);
    dueDate = dayKey(d);
    dueTime = timeOf(d);
  });

  // Время с предлогом: в 15:00, к 9, в 18.30, в 7 часов
  if (!dueTime) {
    take(new RegExp(`${S}(?:в|во|к|at)\\s*(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*(?:ч|час|часа|часов))?${E}`, 'iu'), (m) => {
      const h = Number(m[1]);
      const min = m[2] ? Number(m[2]) : 0;
      if (h > 23 || min > 59) return false;
      dueTime = makeTime(h, min);
    });
  }

  // Даты
  if (!dueDate) {
    const rel: [string, number][] = [['послезавтра', 2], ['завтра', 1], ['сегодня', 0]];
    for (const [w, n] of rel) {
      if (take(new RegExp(`${S}${w}${E}`, 'iu'), () => { dueDate = addDays(today, n); })) break;
    }
  }
  if (!dueDate) {
    take(new RegExp(`${S}через\\s+(\\d+\\s+)?(день|дня|дней|неделю|недели|недель|месяц|месяца|месяцев)${E}`, 'iu'), (m) => {
      const n = m[1] ? Number(m[1]) : 1;
      const unit = m[2].toLowerCase();
      if (unit.startsWith('д')) dueDate = addDays(today, n);
      else if (unit.startsWith('н')) dueDate = addDays(today, n * 7);
      else dueDate = addMonths(today, n);
    });
  }
  if (!dueDate) {
    take(new RegExp(`${S}(?:(?:в|во)\\s+)?(понедельник|вторник|среду|среда|четверг|пятницу|пятница|субботу|суббота|воскресенье|пн|вт|ср|чт|пт|сб|вс)${E}`, 'iu'), (m) => {
      const word = m[1].toLowerCase();
      const target = WEEKDAY_WORDS.find(([re]) => re.test(word))?.[1];
      if (target === undefined) return false;
      let diff = (target - weekday(today) + 7) % 7;
      if (diff === 0) diff = 7;
      dueDate = addDays(today, diff);
    });
  }
  if (!dueDate) {
    const monthsRe = MONTHS_GEN.join('|');
    take(new RegExp(`${S}(\\d{1,2})\\s+(${monthsRe})(?:\\s+(\\d{4}))?${E}`, 'iu'), (m) => {
      const day = Number(m[1]);
      const month = MONTHS_GEN.indexOf(m[2].toLowerCase());
      let year = m[3] ? Number(m[3]) : now.getFullYear();
      let d = new Date(year, month, day);
      if (d.getMonth() !== month) return false;
      if (!m[3] && dayKey(d) < today) d = new Date(++year, month, day);
      dueDate = dayKey(d);
    });
  }
  if (!dueDate) {
    take(new RegExp(`${S}(\\d{1,2})[./](\\d{1,2})(?:[./](\\d{2,4}))?${E}`, 'u'), (m) => {
      const day = Number(m[1]);
      const month = Number(m[2]) - 1;
      if (month < 0 || month > 11 || day < 1 || day > 31) return false;
      let year = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : now.getFullYear();
      let d = new Date(year, month, day);
      if (d.getMonth() !== month) return false;
      if (!m[3] && dayKey(d) < today) d = new Date(++year, month, day);
      dueDate = dayKey(d);
    });
  }

  // Время без предлога: 15:00
  if (!dueTime) {
    take(new RegExp(`${S}(\\d{1,2}):(\\d{2})${E}`, 'u'), (m) => {
      const h = Number(m[1]);
      const min = Number(m[2]);
      if (h > 23 || min > 59) return false;
      dueTime = makeTime(h, min);
    });
  }
  // Части дня
  if (!dueTime) {
    const parts: [string, string][] = [['утром', '09:00'], ['днём|днем', '13:00'], ['вечером', '19:00'], ['ночью', '22:00']];
    for (const [w, t] of parts) {
      if (take(new RegExp(`${S}(${w})${E}`, 'iu'), () => { dueTime = t; })) break;
    }
  }

  // Время без даты → сегодня, а если уже прошло → завтра
  if (dueTime && !dueDate) {
    dueDate = (dueTime as string) > timeOf(now) ? today : addDays(today, 1);
  }
  // Повтор без даты → начиная с сегодня
  if (repeat && !dueDate) dueDate = today;

  const title = rest.replace(/\s+/g, ' ').trim() || input.trim();

  const chips: string[] = [];
  if (dueDate) chips.push(`📅 ${formatDayLabel(dueDate, today)}`);
  if (dueTime) chips.push(`⏰ ${dueTime}`);
  if (priority) chips.push(`🚩 P${priority}`);
  if (listName) chips.push(`# ${listName}`);
  if (repeat) chips.push(`🔁 ${REPEAT_LABEL[repeat as Repeat]}`);

  return { title, dueDate, dueTime, priority, listName, repeat, chips };
}
