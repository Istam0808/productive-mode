import { addDays, addMonths, dayKey, formatDayLabel, makeTime, MONTHS_GEN, timeOf, weekday } from './dates.ts';
import { tr } from './i18n.ts';
import type { DayKey, Priority, Repeat } from './types.ts';

/**
 * Быстрый ввод задач на естественном языке (как в Todoist). Понимает сразу три языка:
 *   «Позвонить маме завтра в 19:00 !1 #личное каждую неделю»
 *   «Call mom tomorrow at 7pm !1 #personal every week»
 *   «Onamga qo'ng'iroq ertaga soat 19:00 da !1 #shaxsiy har hafta»
 */
export interface ParsedChip {
  icon: 'calendar-outline' | 'alarm' | 'flag' | 'tag-outline' | 'repeat';
  label: string;
}

export interface ParsedTask {
  title: string;
  dueDate: DayKey | null;
  dueTime: string | null;
  priority: Priority | null;
  listName: string | null;
  repeat: Repeat | null;
  chips: ParsedChip[];
}

const S = '(?:^|\\s)'; // начало слова (\b не работает с кириллицей)
const E = '(?=\\s|$|[,.!?;](?:\\s|$))'; // конец слова (точка внутри «monday.com» — не конец)

/** Слова дней недели на всех языках → номер дня (0 — воскресенье). */
const WEEKDAY_WORDS: [string, number][] = [
  ['понедельник|пн|monday|mon|dushanba', 1],
  ['вторник|вт|tuesday|tues|tue|seshanba', 2],
  ['среду|среда|ср|wednesday|wed|chorshanba', 3],
  ['четверг|чт|thursday|thurs|thur|thu|payshanba', 4],
  ['пятницу|пятница|пт|friday|fri|juma', 5],
  ['субботу|суббота|сб|saturday|shanba', 6],
  ['воскресенье|вс|sunday|yakshanba', 0],
];

const EN_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];

/** Название месяца на любом языке (в т. ч. «jan», «sept») → номер месяца 0…11. */
function monthIndex(word: string): number {
  const w = word.toLowerCase();
  let i = MONTHS_GEN.indexOf(w);
  if (i >= 0) return i;
  i = UZ_MONTHS.indexOf(w);
  if (i >= 0) return i;
  if (w === 'sept') return 8;
  return EN_MONTHS.findIndex((m) => m === w || (w.length >= 3 && m.startsWith(w)));
}

const MONTH_WORDS = [
  ...MONTHS_GEN,
  ...UZ_MONTHS,
  ...EN_MONTHS,
  'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sept', 'sep', 'oct', 'nov', 'dec',
].join('|');

export function repeatLabel(r: Repeat): string {
  return tr(`repeat.${r}`);
}

/** 7 + pm → 19; 12 + am → 0 */
function to24(h: number, ampm?: string): number {
  if (!ampm) return h;
  const pm = ampm.toLowerCase() === 'pm';
  if (h === 12) return pm ? 12 : 0;
  return pm ? h + 12 : h;
}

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
  const setTime = (h: number, min: number): boolean | void => {
    if (h > 23 || min > 59) return false;
    dueTime = makeTime(h, min);
  };

  // Повтор
  const repeats: [string, Repeat][] = [
    ['каждый день|ежедневно|every\\s+day|everyday|daily|har\\s+kuni', 'daily'],
    ['по будням|каждый будний день|every\\s+weekday|on\\s+weekdays|weekdays|ish\\s+kunlari|har\\s+ish\\s+kuni', 'weekdays'],
    ['каждую неделю|еженедельно|раз в неделю|every\\s+week|weekly|once\\s+a\\s+week|har\\s+hafta|haftada\\s+bir', 'weekly'],
    ['каждый месяц|ежемесячно|раз в месяц|every\\s+month|monthly|once\\s+a\\s+month|har\\s+oy|oyda\\s+bir', 'monthly'],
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
  take(/(?:^|\s)#([\p{L}\p{N}_'ʻ‘-]+)/u, (m) => { listName = m[1]; });

  // Относительное время: через 30 минут · in 30 minutes · 30 daqiqadan keyin
  const relTime = (n: number, isHour: boolean) => {
    const d = new Date(now.getTime() + n * (isHour ? 60 : 1) * 60_000);
    dueDate = dayKey(d);
    dueTime = timeOf(d);
  };
  take(new RegExp(`${S}через\\s+(\\d+\\s+)?(минуту|минуты|минут|мин|час|часа|часов)${E}`, 'iu'), (m) => {
    relTime(m[1] ? Number(m[1]) : 1, /^ч/i.test(m[2]));
  }) ||
    take(new RegExp(`${S}in\\s+(\\d+|an?)\\s*(minutes|minute|mins|min|hours|hour|hrs|hr|h)${E}`, 'iu'), (m) => {
      relTime(/^\d/.test(m[1]) ? Number(m[1]) : 1, /^h/i.test(m[2]));
    }) ||
    take(new RegExp(`${S}(\\d+|bir)\\s*(daqiqa|minut|soat)dan\\s+keyin${E}`, 'iu'), (m) => {
      relTime(/^\d/.test(m[1]) ? Number(m[1]) : 1, /^s/i.test(m[2]));
    });

  // Время: в 15:00, к 9 · at 7pm, at 19:30 · soat 9 da, 15:00 da
  if (!dueTime) {
    take(new RegExp(`${S}(?:в|во|к)\\s*(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*(?:ч|час|часа|часов))?${E}`, 'iu'), (m) =>
      setTime(Number(m[1]), m[2] ? Number(m[2]) : 0),
    ) ||
      take(new RegExp(`${S}at\\s*(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm)?${E}`, 'iu'), (m) =>
        setTime(to24(Number(m[1]), m[3]), m[2] ? Number(m[2]) : 0),
      ) ||
      take(new RegExp(`${S}soat\\s*(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*(?:da|ga))?${E}`, 'iu'), (m) =>
        setTime(Number(m[1]), m[2] ? Number(m[2]) : 0),
      ) ||
      take(new RegExp(`${S}(\\d{1,2})(?::(\\d{2}))?\\s?(am|pm)${E}`, 'iu'), (m) => setTime(to24(Number(m[1]), m[3]), m[2] ? Number(m[2]) : 0)) ||
      take(new RegExp(`${S}(\\d{1,2}):(\\d{2})\\s*(?:da|ga)${E}`, 'iu'), (m) => setTime(Number(m[1]), Number(m[2])));
  }

  // Даты: сегодня/завтра · today/tomorrow · bugun/ertaga
  if (!dueDate) {
    const rel: [string, number][] = [
      ['послезавтра|day\\s+after\\s+tomorrow|indinga|indin', 2],
      ['завтра|tomorrow|ertaga', 1],
      ['сегодня|today|bugun', 0],
    ];
    for (const [w, n] of rel) {
      if (take(new RegExp(`${S}(?:${w})${E}`, 'iu'), () => { dueDate = addDays(today, n); })) break;
    }
  }
  // через 2 недели · in 2 weeks · next week · 2 haftadan keyin
  if (!dueDate) {
    const shift = (n: number, unit: 'd' | 'w' | 'm') => {
      dueDate = unit === 'd' ? addDays(today, n) : unit === 'w' ? addDays(today, n * 7) : addMonths(today, n);
    };
    const unitOf = (u: string): 'd' | 'w' | 'm' => {
      const w = u.toLowerCase();
      if (/^(д|day|kun)/.test(w)) return 'd';
      if (/^(н|week|hafta)/.test(w)) return 'w';
      return 'm';
    };
    take(new RegExp(`${S}через\\s+(\\d+\\s+)?(день|дня|дней|неделю|недели|недель|месяц|месяца|месяцев)${E}`, 'iu'), (m) => {
      shift(m[1] ? Number(m[1]) : 1, unitOf(m[2]));
    }) ||
      take(new RegExp(`${S}in\\s+(\\d+|an?)\\s+(days?|weeks?|months?)${E}`, 'iu'), (m) => {
        shift(/^\d/.test(m[1]) ? Number(m[1]) : 1, unitOf(m[2]));
      }) ||
      take(new RegExp(`${S}next\\s+(week|month)${E}`, 'iu'), (m) => {
        shift(1, unitOf(m[1]));
      }) ||
      take(new RegExp(`${S}(\\d+|bir)\\s*(kun|hafta|oy)dan\\s+keyin${E}`, 'iu'), (m) => {
        shift(/^\d/.test(m[1]) ? Number(m[1]) : 1, unitOf(m[2]));
      }) ||
      take(new RegExp(`${S}keyingi\\s+(hafta|oy)${E}`, 'iu'), (m) => {
        shift(1, unitOf(m[1]));
      });
  }
  // День недели: в пятницу · on friday · juma kuni
  if (!dueDate) {
    const all = WEEKDAY_WORDS.map(([w]) => w).join('|');
    take(new RegExp(`${S}(?:(?:в|во|on|next)\\s+)?(${all})(?:\\s+kuni)?${E}`, 'iu'), (m) => {
      const word = m[1].toLowerCase();
      const target = WEEKDAY_WORDS.find(([w]) => new RegExp(`^(${w})$`, 'iu').test(word))?.[1];
      if (target === undefined) return false;
      let diff = (target - weekday(today) + 7) % 7;
      if (diff === 0) diff = 7;
      dueDate = addDays(today, diff);
    });
  }
  // Дата словами: 3 января · 3 january · january 3rd · 3-yanvar
  if (!dueDate) {
    const setDate = (day: number, month: number, y?: string): boolean | void => {
      if (month < 0) return false;
      let year = y ? Number(y) : now.getFullYear();
      let d = new Date(year, month, day);
      if (d.getMonth() !== month) return false;
      if (!y && dayKey(d) < today) d = new Date(++year, month, day);
      dueDate = dayKey(d);
    };
    take(new RegExp(`${S}(\\d{1,2})(?:-|\\s+)(${MONTH_WORDS})(?:\\s+(\\d{4}))?${E}`, 'iu'), (m) =>
      setDate(Number(m[1]), monthIndex(m[2]), m[3]),
    ) ||
      take(new RegExp(`${S}(${MONTH_WORDS})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?${E}`, 'iu'), (m) =>
        setDate(Number(m[2]), monthIndex(m[1]), m[3]),
      );
  }
  // Дата числом: 15.12, 15/12/2027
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
    take(new RegExp(`${S}(\\d{1,2}):(\\d{2})${E}`, 'u'), (m) => setTime(Number(m[1]), Number(m[2])));
  }
  // Части дня (только однозначные выражения, чтобы не съесть слово из названия)
  if (!dueTime) {
    const parts: [string, string][] = [
      ['утром|in\\s+the\\s+morning|this\\s+morning|ertalab', '09:00'],
      ['днём|днем|in\\s+the\\s+afternoon|this\\s+afternoon|kunduzi|tushdan\\s+keyin', '13:00'],
      ['вечером|in\\s+the\\s+evening|this\\s+evening|tonight|kechqurun', '19:00'],
      ['ночью|at\\s+night|kechasi', '22:00'],
    ];
    for (const [w, t] of parts) {
      if (take(new RegExp(`${S}(?:${w})${E}`, 'iu'), () => { dueTime = t; })) break;
    }
  }

  // Время без даты → сегодня, а если уже прошло → завтра
  if (dueTime && !dueDate) {
    dueDate = (dueTime as string) > timeOf(now) ? today : addDays(today, 1);
  }
  // Повтор без даты → начиная с сегодня
  if (repeat && !dueDate) dueDate = today;

  const title = rest.replace(/\s+/g, ' ').trim() || input.trim();

  const chips: ParsedChip[] = [];
  if (dueDate) chips.push({ icon: 'calendar-outline', label: formatDayLabel(dueDate, today) });
  if (dueTime) chips.push({ icon: 'alarm', label: dueTime });
  if (priority) chips.push({ icon: 'flag', label: `P${priority}` });
  if (listName) chips.push({ icon: 'tag-outline', label: listName });
  if (repeat) chips.push({ icon: 'repeat', label: repeatLabel(repeat) });

  return { title, dueDate, dueTime, priority, listName, repeat, chips };
}
