import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickAdd } from '../src/lib/parse.ts';
import { bestStreak, canFreezeYesterday, habitStreak, levelInfo, nextDueDate } from '../src/lib/logic.ts';
import { addDays, formatDayLabel, formatRange } from '../src/lib/dates.ts';
import { pickLang, setLang, translate } from '../src/lib/i18n.ts';
import { existsSync, readdirSync } from 'node:fs';
import { HABIT_ICONS, ICON_NAMES, LIST_ICONS, TREE_ICONS, toIcon } from '../src/lib/icons.ts';
import { STRINGS } from '../src/lib/locales/index.ts';
import type { Habit } from '../src/lib/types.ts';

// Понедельник, 30 ноября 2026, 10:00
const NOW = new Date(2026, 10, 30, 10, 0);

test('быстрый ввод: дата, время, приоритет, список', () => {
  const p = parseQuickAdd('Позвонить маме завтра в 19:00 !1 #личное', NOW);
  assert.equal(p.title, 'Позвонить маме');
  assert.equal(p.dueDate, '2026-12-01');
  assert.equal(p.dueTime, '19:00');
  assert.equal(p.priority, 1);
  assert.equal(p.listName, 'личное');
});

test('быстрый ввод: день недели и повтор', () => {
  const p = parseQuickAdd('Спортзал в пятницу каждую неделю', NOW);
  assert.equal(p.title, 'Спортзал');
  assert.equal(p.dueDate, '2026-12-04');
  assert.equal(p.repeat, 'weekly');
});

test('быстрый ввод: время без даты уже прошло → завтра', () => {
  const p = parseQuickAdd('Отчёт к 9', NOW);
  assert.equal(p.title, 'Отчёт');
  assert.equal(p.dueTime, '09:00');
  assert.equal(p.dueDate, '2026-12-01');
});

test('быстрый ввод: дата числом и текстом', () => {
  assert.equal(parseQuickAdd('Оплатить 15.12', NOW).dueDate, '2026-12-15');
  assert.equal(parseQuickAdd('ДР Ани 3 января', NOW).dueDate, '2027-01-03');
  assert.equal(parseQuickAdd('Отпуск через 2 недели', NOW).dueDate, '2026-12-14');
});

test('быстрый ввод: через 30 минут', () => {
  const p = parseQuickAdd('Выключить духовку через 30 минут', NOW);
  assert.equal(p.title, 'Выключить духовку');
  assert.equal(p.dueDate, '2026-11-30');
  assert.equal(p.dueTime, '10:30');
});

test('быстрый ввод: обычный текст не портится', () => {
  const p = parseQuickAdd('Прочитать книгу', NOW);
  assert.equal(p.title, 'Прочитать книгу');
  assert.equal(p.dueDate, null);
  assert.equal(p.priority, null);
});

test('повторяющиеся задачи переходят на будущее', () => {
  const today = '2026-11-30';
  assert.equal(nextDueDate(today, 'daily', today), '2026-12-01');
  assert.equal(nextDueDate('2026-11-25', 'daily', today), '2026-12-01');
  assert.equal(nextDueDate('2026-11-27', 'weekdays', '2026-11-27'), '2026-11-30');
  assert.equal(nextDueDate('2026-01-31', 'monthly', '2026-01-31'), '2026-02-28');
});

function habit(log: string[], frozen: string[] = [], days = [0, 1, 2, 3, 4, 5, 6]): Habit {
  return {
    id: 'h', name: 'Вода', icon: 'cup', color: '#000', days, reminderTime: null,
    log: Object.fromEntries(log.map((k) => [k, true])),
    frozen: Object.fromEntries(frozen.map((k) => [k, true])),
    createdAt: new Date(2026, 10, 1).getTime(), archived: false,
  };
}

test('серия привычки', () => {
  const today = '2026-11-30';
  const days = (n: number, from = today) => Array.from({ length: n }, (_, i) => addDays(from, -i));
  assert.equal(habitStreak(habit(days(5)), today), 5);
  // сегодня ещё не отмечено — серия не сгорает
  assert.equal(habitStreak(habit(days(3, '2026-11-29')), today), 3);
  // пропуск позавчера рвёт серию
  assert.equal(habitStreak(habit(['2026-11-30', '2026-11-29', '2026-11-27']), today), 2);
  // заморозка сохраняет
  assert.equal(habitStreak(habit(['2026-11-30', '2026-11-29', '2026-11-27'], ['2026-11-28']), today), 3);
  assert.equal(bestStreak(habit([...days(4, '2026-11-20'), ...days(2)]), today), 4);
});

test('серия учитывает только запланированные дни', () => {
  // только будни; выходные 28–29 ноября пропущены без вреда
  const h = habit(['2026-11-30', '2026-11-27', '2026-11-26'], [], [1, 2, 3, 4, 5]);
  assert.equal(habitStreak(h, '2026-11-30'), 3);
});

test('заморозка доступна только для вчерашнего пропуска', () => {
  const today = '2026-11-30';
  assert.equal(canFreezeYesterday(habit(['2026-11-28', '2026-11-27']), today), true);
  assert.equal(canFreezeYesterday(habit(['2026-11-29']), today), false);
  assert.equal(canFreezeYesterday(habit([]), today), false);
});

test('уровни', () => {
  setLang('ru');
  assert.equal(levelInfo(0).level, 1);
  assert.equal(levelInfo(99).level, 1);
  assert.equal(levelInfo(100).level, 2);
  assert.equal(levelInfo(1000).level, 5);
  assert.equal(levelInfo(1000).title, 'Практик');
  setLang('en');
  assert.equal(levelInfo(1000).title, 'Practitioner');
  setLang('uz');
  assert.equal(levelInfo(1000).title, 'Amaliyotchi');
  setLang('ru');
});

/* ───────────── Переводы ───────────── */

test('переводы: склонения по числу', () => {
  assert.equal(translate('ru', 'count.tasks', { count: 1 }), '1 задача');
  assert.equal(translate('ru', 'count.tasks', { count: 3 }), '3 задачи');
  assert.equal(translate('ru', 'count.tasks', { count: 11 }), '11 задач');
  assert.equal(translate('ru', 'count.tasks', { count: 21 }), '21 задача');
  assert.equal(translate('en', 'count.tasks', { count: 1 }), '1 task');
  assert.equal(translate('en', 'count.tasks', { count: 5 }), '5 tasks');
  assert.equal(translate('uz', 'count.tasks', { count: 5 }), '5 ta vazifa');
  assert.equal(translate('en', 'level.label', { n: 4 }), 'Level 4');
});

test('переводы: у каждой строки есть все три языка без эмодзи', () => {
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2705}\u{23F0}]/u;
  for (const [key, entry] of Object.entries(STRINGS)) {
    for (const lang of ['ru', 'uz', 'en'] as const) {
      const v = (entry as Record<string, unknown>)[lang];
      assert.ok(v, `${key}: нет перевода ${lang}`);
      assert.ok(!emoji.test(JSON.stringify(v)), `${key}/${lang}: эмодзи в тексте`);
    }
    // узбекская латиница: апострофы только ʻ и ʼ
    assert.ok(!/[oOgG]['‘’]/.test(JSON.stringify((entry as Record<string, unknown>).uz)), `${key}: узбекский апостроф`);
  }
});

test('переводы: язык системы', () => {
  assert.equal(pickLang(['uz', 'ru']), 'uz');
  assert.equal(pickLang(['de', 'en']), 'en');
  assert.equal(pickLang(['fr']), 'en');
  assert.equal(pickLang(['ru-RU']), 'ru');
});

test('переводы: даты на трёх языках', () => {
  const today = '2026-11-30';
  setLang('en');
  assert.equal(formatDayLabel('2026-12-01', today), 'Tomorrow');
  assert.equal(formatDayLabel('2026-12-04', today), 'Friday');
  assert.equal(formatDayLabel('2026-12-15', today), 'December 15');
  assert.equal(formatRange(new Date(2026, 10, 30), new Date(2026, 11, 6)), 'November 30 – December 6');
  setLang('uz');
  assert.equal(formatDayLabel('2026-12-01', today), 'Ertaga');
  assert.equal(formatDayLabel('2026-12-15', today), '15-dekabr');
  assert.equal(formatRange(new Date(2026, 11, 1), new Date(2026, 11, 7)), '1–7-dekabr');
  setLang('ru');
  assert.equal(formatDayLabel('2026-12-04', today), 'Пятница');
  assert.equal(formatRange(new Date(2026, 11, 1), new Date(2026, 11, 7)), '1 – 7 декабря');
});

test('эмодзи и глифы из старых данных становятся иконками 3dicons', () => {
  assert.equal(toIcon('💧', 'star'), 'cup');
  assert.equal(toIcon('✍️', 'star'), 'pencil');
  assert.equal(toIcon('briefcase', 'star'), 'travel');
  assert.equal(toIcon('inbox-arrow-down', 'folder'), 'mail');
  assert.equal(toIcon('leaf-off', 'tree'), 'tree');
  assert.equal(toIcon('heart', 'star'), 'heart');
  assert.equal(toIcon('🦄', 'star'), 'star');
  assert.equal(toIcon('lightning-bolt', 'star'), 'star');
  assert.equal(toIcon(undefined, 'folder'), 'folder');
});

test('у каждой иконки есть рендер в assets/icons3d и наоборот', () => {
  const dir = new URL('../assets/icons3d/', import.meta.url);
  for (const name of ICON_NAMES) assert.ok(existsSync(new URL(`${name}.webp`, dir)), name);
  const files = readdirSync(dir).map((f) => f.replace(/\.webp$/, ''));
  assert.deepEqual([...files].sort(), [...ICON_NAMES].sort());
  for (const set of [LIST_ICONS, HABIT_ICONS, TREE_ICONS]) assert.equal(new Set(set).size, set.length);
});

/* ───────────── Быстрый ввод на английском и узбекском ───────────── */

test('quick add (en): tomorrow at 7pm, priority, list, repeat', () => {
  const p = parseQuickAdd('Call mom tomorrow at 7pm !1 #personal every week', NOW);
  assert.equal(p.title, 'Call mom');
  assert.equal(p.dueDate, '2026-12-01');
  assert.equal(p.dueTime, '19:00');
  assert.equal(p.priority, 1);
  assert.equal(p.listName, 'personal');
  assert.equal(p.repeat, 'weekly');
});

test('quick add (en): weekday, month names, relative', () => {
  assert.equal(parseQuickAdd('Gym on friday', NOW).dueDate, '2026-12-04');
  assert.equal(parseQuickAdd('Dentist december 15th', NOW).dueDate, '2026-12-15');
  assert.equal(parseQuickAdd('Pay rent 3 jan', NOW).dueDate, '2027-01-03');
  const r = parseQuickAdd('Check oven in 30 minutes', NOW);
  assert.equal(r.title, 'Check oven');
  assert.equal(r.dueTime, '10:30');
  assert.equal(parseQuickAdd('Plan trip next week', NOW).dueDate, '2026-12-07');
  assert.equal(parseQuickAdd('Report tonight', NOW).dueTime, '19:00');
  assert.equal(parseQuickAdd('Standup daily at 9:30am', NOW).repeat, 'daily');
  assert.equal(parseQuickAdd('Standup daily at 9:30am', NOW).dueTime, '09:30');
});

test('quick add (en): plain words stay in the title', () => {
  const p = parseQuickAdd('Buy a monday.com subscription', NOW);
  assert.equal(p.title, 'Buy a monday.com subscription');
  assert.equal(parseQuickAdd('Read about May', NOW).dueDate, null);
});

test('tezkor kiritish (uz): ertaga soat 19:00 da, har kuni', () => {
  const p = parseQuickAdd('Onamga qoʻngʻiroq ertaga soat 19:00 da !2 #shaxsiy', NOW);
  assert.equal(p.title, 'Onamga qoʻngʻiroq');
  assert.equal(p.dueDate, '2026-12-01');
  assert.equal(p.dueTime, '19:00');
  assert.equal(p.priority, 2);
  assert.equal(p.listName, 'shaxsiy');
  assert.equal(parseQuickAdd('Yugurish har kuni', NOW).repeat, 'daily');
  assert.equal(parseQuickAdd('Hisobot juma kuni', NOW).dueDate, '2026-12-04');
  assert.equal(parseQuickAdd('Uchrashuv 3-yanvar', NOW).dueDate, '2027-01-03');
  assert.equal(parseQuickAdd('Choy 30 daqiqadan keyin', NOW).dueTime, '10:30');
  assert.equal(parseQuickAdd('Kitob kechqurun', NOW).dueTime, '19:00');
  assert.equal(parseQuickAdd('Sayohat indinga', NOW).dueDate, '2026-12-02');
});
