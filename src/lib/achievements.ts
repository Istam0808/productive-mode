import { dayKey } from './dates';
import { habitStreak, levelInfo } from './logic';
import type { AppData } from './types';

export interface Achievement {
  id: string;
  emoji: string;
  title: string;
  desc: string;
  check: (d: AppData) => boolean;
}

const maxStreak = (d: AppData) => {
  const today = dayKey();
  return d.habits.reduce((m, h) => Math.max(m, habitStreak(h, today)), 0);
};

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_task', emoji: '🎯', title: 'Первый шаг', desc: 'Выполни первую задачу', check: (d) => d.counters.tasksDone >= 1 },
  { id: 'tasks_10', emoji: '✅', title: 'Разгон', desc: 'Выполни 10 задач', check: (d) => d.counters.tasksDone >= 10 },
  { id: 'tasks_50', emoji: '🚀', title: 'Ракета', desc: 'Выполни 50 задач', check: (d) => d.counters.tasksDone >= 50 },
  { id: 'tasks_100', emoji: '🏆', title: 'Сотня', desc: 'Выполни 100 задач', check: (d) => d.counters.tasksDone >= 100 },
  { id: 'focus_1', emoji: '🌱', title: 'Первое семечко', desc: 'Заверши фокус-сессию', check: (d) => d.counters.sessionsDone >= 1 },
  { id: 'focus_10', emoji: '🌳', title: 'Роща', desc: 'Вырасти 10 деревьев', check: (d) => d.counters.sessionsDone >= 10 },
  { id: 'focus_50', emoji: '🌲', title: 'Настоящий лес', desc: 'Вырасти 50 деревьев', check: (d) => d.counters.sessionsDone >= 50 },
  {
    id: 'deep_work',
    emoji: '🧠',
    title: 'Глубокая работа',
    desc: '4 фокус-сессии за один день',
    check: (d) => (d.daily[dayKey()]?.sessions ?? 0) >= 4,
  },
  { id: 'streak_7', emoji: '🔥', title: 'Неделя силы', desc: 'Серия привычки 7 дней', check: (d) => maxStreak(d) >= 7 },
  { id: 'streak_30', emoji: '💎', title: 'Железная воля', desc: 'Серия привычки 30 дней', check: (d) => maxStreak(d) >= 30 },
  { id: 'early_bird', emoji: '🐦', title: 'Ранняя пташка', desc: 'Выполни задачу до 8 утра', check: (d) => d.counters.earlyBird >= 1 },
  { id: 'night_owl', emoji: '🦉', title: 'Сова', desc: 'Выполни задачу после 23:00', check: (d) => d.counters.nightOwl >= 1 },
  {
    id: 'strategist',
    emoji: '🧭',
    title: 'Стратег',
    desc: '5 задач «Важно, не срочно» — самый ценный квадрант',
    check: (d) => d.counters.importantDone >= 5,
  },
  {
    id: 'clean_day',
    emoji: '🧘',
    title: 'Чистый день',
    desc: 'Закрой все задачи на сегодня (минимум 3)',
    check: (d) => {
      const today = dayKey();
      const left = d.tasks.some((t) => !t.done && t.dueDate !== null && t.dueDate <= today);
      return !left && (d.daily[today]?.tasks ?? 0) >= 3;
    },
  },
  { id: 'level_5', emoji: '⭐', title: 'Практик', desc: 'Достигни 5 уровня', check: (d) => levelInfo(d.xp).level >= 5 },
  { id: 'level_10', emoji: '👑', title: 'Профи', desc: 'Достигни 10 уровня', check: (d) => levelInfo(d.xp).level >= 10 },
];

export const TIPS: { title: string; text: string }[] = [
  { title: 'Съешь лягушку', text: 'Начни утро с самой неприятной важной задачи — дальше всё пойдёт легче.' },
  { title: 'Правило 2 минут', text: 'Если дело занимает меньше двух минут — сделай его сразу, не записывая.' },
  { title: 'Помидор', text: '25 минут фокуса, 5 минут отдыха. После 4 циклов — длинный перерыв.' },
  { title: 'Матрица Эйзенхауэра', text: 'Больше времени — квадранту «Важно, не срочно». Там рост и стратегия.' },
  { title: 'Три главных дела', text: 'Выбери на день 3 задачи, которые точно должны быть сделаны. Остальное — бонус.' },
  { title: 'Тайм-блокинг', text: 'Ставь задачам время. То, что в календаре, делается чаще, чем просто список.' },
  { title: 'Закон Паркинсона', text: 'Работа занимает всё отведённое время. Дай задаче жёсткий лимит.' },
  { title: 'Правило 80/20', text: '20% усилий дают 80% результата. Найди эти 20% в своём списке.' },
  { title: 'Не разрывай цепь', text: 'Отмечай привычку каждый день. Длинная серия сама мотивирует продолжать.' },
  { title: 'Вечерний обзор', text: 'Перед сном перенеси незакрытые задачи и выбери главное на завтра.' },
  { title: 'Одна задача', text: 'Многозадачность съедает до 40% продуктивности. Работай над одним.' },
  { title: 'Маленький шаг', text: 'Застрял? Разбей задачу на подзадачи так, чтобы первый шаг был смешно простым.' },
];
