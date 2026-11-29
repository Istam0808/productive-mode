import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickAdd } from '../src/lib/parse.ts';
import { bestStreak, canFreezeYesterday, habitStreak, levelInfo, nextDueDate } from '../src/lib/logic.ts';
import { addDays, plural } from '../src/lib/dates.ts';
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
    id: 'h', name: 'Вода', emoji: '💧', color: '#000', days, reminderTime: null,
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

test('уровни и склонения', () => {
  assert.equal(levelInfo(0).level, 1);
  assert.equal(levelInfo(99).level, 1);
  assert.equal(levelInfo(100).level, 2);
  assert.equal(levelInfo(1000).level, 5);
  assert.equal(plural(1, 'задача', 'задачи', 'задач'), 'задача');
  assert.equal(plural(3, 'задача', 'задачи', 'задач'), 'задачи');
  assert.equal(plural(11, 'задача', 'задачи', 'задач'), 'задач');
  assert.equal(plural(21, 'задача', 'задачи', 'задач'), 'задача');
});
