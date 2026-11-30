import type { DayKey, Task } from './types.ts';

/** Поля, которые правит редактор задачи. */
export type TaskDraft = Pick<Task, 'title' | 'notes' | 'listId' | 'priority' | 'dueDate' | 'dueTime' | 'reminder' | 'repeat' | 'subtasks' | 'estimate'>;

const DRAFT_KEYS = ['title', 'notes', 'listId', 'priority', 'dueDate', 'dueTime', 'reminder', 'repeat', 'subtasks', 'estimate'] as const satisfies readonly (keyof TaskDraft)[];

function pickDraft(t: TaskDraft): TaskDraft {
  const out = {} as TaskDraft;
  for (const key of DRAFT_KEYS) Object.assign(out, { [key]: t[key] });
  return out;
}

/**
 * Применяет правку к задаче и возвращает только изменившиеся поля — их и надо записать.
 * Заодно держит поля согласованными: время без даты ставит на сегодня, без даты нет ни времени, ни повтора,
 * без времени нет напоминания, а при первом выборе времени включается напоминание по умолчанию.
 */
export function draftChanges(base: TaskDraft, patch: Partial<TaskDraft>, today: DayKey, defaultReminder: number): Partial<TaskDraft> {
  const next: TaskDraft = { ...pickDraft(base), ...patch };
  // время без даты → сегодня, но не когда дату только что сняли: тогда уходит и время
  if (next.dueTime && !next.dueDate && !('dueDate' in patch)) next.dueDate = today;
  if (!next.dueDate) {
    next.dueTime = null;
    next.repeat = 'none';
  }
  if (!next.dueTime) next.reminder = null;
  else if (patch.dueTime && base.dueTime === null && next.reminder === null) next.reminder = defaultReminder;

  const changes: Partial<TaskDraft> = {};
  for (const key of DRAFT_KEYS) {
    if (next[key] !== base[key]) Object.assign(changes, { [key]: next[key] });
  }
  return changes;
}
