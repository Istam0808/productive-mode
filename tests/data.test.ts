import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readStored } from '../src/lib/stored.ts';
import { draftChanges, type TaskDraft } from '../src/lib/task-draft.ts';
import type { Task } from '../src/lib/types.ts';

const TODAY = '2026-11-30';

/* ───────────── Чтение хранилища ───────────── */

const migrate = (raw: { tasks?: string[] }) => {
  if (!raw || typeof raw !== 'object') throw new TypeError('not an object');
  return { tasks: raw.tasks ?? [] };
};

test('хранилище: пусто только когда ключа нет', () => {
  assert.deepEqual(readStored(null, migrate), { kind: 'empty' });
});

test('хранилище: сохранённые данные читаются', () => {
  assert.deepEqual(readStored('{"tasks":["a"]}', migrate), { kind: 'ok', data: { tasks: ['a'] } });
});

test('хранилище: битый JSON и сбой миграции — «повреждено», а не «пусто»', () => {
  for (const raw of ['{"tasks":', '', 'null', '42']) {
    assert.equal(readStored(raw, migrate).kind, 'corrupt', raw);
  }
});

/* ───────────── Редактор задачи ───────────── */

function task(extra: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Задача',
    notes: '',
    listId: 'inbox',
    priority: 4,
    dueDate: TODAY,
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

test('редактор: в запись попадает только изменённое поле', () => {
  // задача, которую повтор уже перенёс на завтра и у которой сбросил подзадачи
  const live = task({ dueDate: '2026-12-01', repeat: 'daily', subtasks: [{ id: 's', title: 'x', done: false }] });
  assert.deepEqual(draftChanges(live, { notes: 'заметка' }, TODAY, 0), { notes: 'заметка' });
});

test('редактор: без изменений — пустая запись', () => {
  assert.deepEqual(draftChanges(task({ priority: 2 }), { priority: 2 }, TODAY, 0), {});
});

test('редактор: время без даты ставит задачу на сегодня и включает напоминание', () => {
  const base: TaskDraft = task({ dueDate: null });
  assert.deepEqual(draftChanges(base, { dueTime: '18:00' }, TODAY, 15), { dueDate: TODAY, dueTime: '18:00', reminder: 15 });
});

test('редактор: снятая дата убирает время, повтор и напоминание', () => {
  const base = task({ dueTime: '09:00', reminder: 5, repeat: 'weekly' });
  assert.deepEqual(draftChanges(base, { dueDate: null }, TODAY, 0), { dueDate: null, dueTime: null, reminder: null, repeat: 'none' });
});

test('редактор: смена времени не трогает выбранное напоминание', () => {
  const base = task({ dueTime: '09:00', reminder: 60 });
  assert.deepEqual(draftChanges(base, { dueTime: '10:00' }, TODAY, 0), { dueTime: '10:00' });
});
