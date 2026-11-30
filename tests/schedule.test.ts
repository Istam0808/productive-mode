import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule, daysFrom, rangeLabel, slotKey, startOfWeek } from '../src/lib/schedule.ts';
import type { Habit, Task } from '../src/lib/types.ts';

// Неделя с понедельника 30 ноября по воскресенье 6 декабря 2026
const WEEK = daysFrom('2026-11-30', 7);

function task(id: string, extra: Partial<Task> = {}): Task {
  return {
    id,
    title: id,
    notes: '',
    listId: 'inbox',
    priority: 4,
    dueDate: null,
    dueTime: null,
    reminder: null,
    repeat: 'none',
    subtasks: [],
    done: false,
    completedAt: null,
    createdAt: 0,
    pomodoros: 0,
    estimate: 0,
    xpAwarded: 0,
    ...extra,
  };
}

test('неделя начинается с понедельника', () => {
  assert.equal(startOfWeek('2026-12-03'), '2026-11-30');
  assert.equal(startOfWeek('2026-12-06'), '2026-11-30');
  assert.equal(startOfWeek('2026-11-30'), '2026-11-30');
  assert.deepEqual(WEEK, ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
});

test('подпись периода', () => {
  assert.equal(rangeLabel(WEEK), '30 ноября – 6 декабря');
  assert.equal(rangeLabel(daysFrom('2026-12-01', 7)), '1 – 7 декабря');
  assert.equal(rangeLabel(['2026-11-30']), '30 ноября');
});

test('задачи раскладываются по дням и часам', () => {
  const s = buildSchedule(
    [
      task('звонок', { dueDate: '2026-12-01', dueTime: '19:30' }),
      task('без времени', { dueDate: '2026-12-02' }),
      task('готово', { dueDate: '2026-11-30', dueTime: '09:00', done: true }),
      task('без даты'),
      task('прошлая неделя', { dueDate: '2026-11-23', dueTime: '10:00' }),
    ],
    [],
    WEEK,
    '2026-11-30',
  );
  assert.deepEqual(s.slots[slotKey('2026-12-01', 19)].map((x) => x.key), ['звонок@2026-12-01']);
  assert.deepEqual(s.allDay['2026-12-02'].map((x) => x.key), ['без времени@2026-12-02']);
  assert.equal(s.slots[slotKey('2026-11-30', 9)].length, 1);
  assert.deepEqual(s.counts['2026-11-30'], { total: 1, done: 1 });
  assert.deepEqual(s.total, { total: 3, done: 1 });
});

test('повторяющаяся задача показывается на будущих днях, но не в прошлом', () => {
  // ежедневная задача просрочена с понедельника, сегодня среда
  const s = buildSchedule([task('зарядка', { dueDate: '2026-11-30', dueTime: '07:00', repeat: 'daily' })], [], WEEK, '2026-12-02');
  const days = WEEK.filter((k) => s.slots[slotKey(k, 7)]?.length);
  assert.deepEqual(days, ['2026-11-30', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  assert.equal(s.slots[slotKey('2026-11-30', 7)][0].kind === 'task' && s.slots[slotKey('2026-11-30', 7)][0].projected, false);
  assert.equal(s.slots[slotKey('2026-12-04', 7)][0].kind === 'task' && s.slots[slotKey('2026-12-04', 7)][0].projected, true);
});

test('по будням: выходные пропускаются', () => {
  const s = buildSchedule([task('стендап', { dueDate: '2026-11-30', dueTime: '10:00', repeat: 'weekdays' })], [], WEEK, '2026-11-30');
  const days = WEEK.filter((k) => s.slots[slotKey(k, 10)]?.length);
  assert.deepEqual(days, ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
});

test('привычки с напоминанием встают в свой час и отмечают выполнение', () => {
  const habit: Habit = {
    id: 'вода',
    name: 'Вода',
    emoji: '💧',
    color: '#3B82F6',
    days: [1, 3, 5], // пн, ср, пт
    reminderTime: '08:15',
    log: { '2026-11-30': true },
    frozen: {},
    createdAt: new Date(2026, 10, 1).getTime(),
    archived: false,
  };
  const s = buildSchedule([], [habit, { ...habit, id: 'без времени', reminderTime: null }], WEEK, '2026-11-30');
  const items = WEEK.flatMap((k) => s.slots[slotKey(k, 8)] ?? []);
  assert.deepEqual(items.map((x) => x.key), ['вода@2026-11-30', 'вода@2026-12-02', 'вода@2026-12-04']);
  assert.equal(items[0].kind === 'habit' && items[0].done, true);
  assert.equal(items[1].kind === 'habit' && items[1].done, false);
  assert.deepEqual(s.total, { total: 0, done: 0 });
});
