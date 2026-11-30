import type { Entry } from './types.ts';

/** Общие слова, даты, навигация, приоритеты, уровни. */
export const common = {
  /* навигация */
  'tab.today': { ru: 'Сегодня', uz: 'Bugun', en: 'Today' },
  'tab.week': { ru: 'Неделя', uz: 'Hafta', en: 'Week' },
  'tab.tasks': { ru: 'Задачи', uz: 'Vazifalar', en: 'Tasks' },
  'tab.focus': { ru: 'Фокус', uz: 'Fokus', en: 'Focus' },
  'tab.habits': { ru: 'Привычки', uz: 'Odatlar', en: 'Habits' },
  'screen.progress': { ru: 'Прогресс', uz: 'Natijalar', en: 'Progress' },
  'screen.settings': { ru: 'Настройки', uz: 'Sozlamalar', en: 'Settings' },
  'screen.task': { ru: 'Задача', uz: 'Vazifa', en: 'Task' },
  'screen.habit': { ru: 'Привычка', uz: 'Odat', en: 'Habit' },

  /* кнопки */
  'btn.cancel': { ru: 'Отмена', uz: 'Bekor qilish', en: 'Cancel' },
  'btn.done': { ru: 'Готово', uz: 'Tayyor', en: 'Done' },
  'btn.save': { ru: 'Сохранить', uz: 'Saqlash', en: 'Save' },
  'btn.delete': { ru: 'Удалить', uz: 'Oʻchirish', en: 'Delete' },
  'btn.close': { ru: 'Закрыть', uz: 'Yopish', en: 'Close' },
  'btn.all': { ru: 'Все', uz: 'Hammasi', en: 'All' },
  'btn.show': { ru: 'Показать', uz: 'Koʻrsatish', en: 'Show' },
  'btn.hide': { ru: 'Скрыть', uz: 'Yashirish', en: 'Hide' },
  'btn.back': { ru: 'Назад', uz: 'Orqaga', en: 'Back' },
  'btn.forward': { ru: 'Вперёд', uz: 'Oldinga', en: 'Forward' },
  'btn.newTask': { ru: 'Новая задача', uz: 'Yangi vazifa', en: 'New task' },
  'btn.newHabit': { ru: 'Новая привычка', uz: 'Yangi odat', en: 'New habit' },
  'btn.add': { ru: 'Добавить', uz: 'Qoʻshish', en: 'Add' },

  /* даты */
  'date.today': { ru: 'Сегодня', uz: 'Bugun', en: 'Today' },
  'date.tomorrow': { ru: 'Завтра', uz: 'Ertaga', en: 'Tomorrow' },
  'date.yesterday': { ru: 'Вчера', uz: 'Kecha', en: 'Yesterday' },
  'date.noDate': { ru: 'Без даты', uz: 'Sanasiz', en: 'No date' },
  'date.min': { ru: '{n} мин', uz: '{n} daq', en: '{n} min' },
  'date.hours': { ru: '{h} ч', uz: '{h} soat', en: '{h} h' },
  'date.hoursMin': { ru: '{h} ч {m} мин', uz: '{h} soat {m} daq', en: '{h} h {m} min' },
  'date.minutes': {
    ru: { one: '{count} минуту', few: '{count} минуты', many: '{count} минут' },
    uz: { one: '{count} daqiqa' },
    en: { one: '{count} minute', other: '{count} minutes' },
  },
  'date.days': {
    ru: { one: '{count} день', few: '{count} дня', many: '{count} дней' },
    uz: { one: '{count} kun' },
    en: { one: '{count} day', other: '{count} days' },
  },

  'greet.night': { ru: 'Доброй ночи', uz: 'Xayrli tun', en: 'Good night' },
  'greet.morning': { ru: 'Доброе утро', uz: 'Xayrli tong', en: 'Good morning' },
  'greet.day': { ru: 'Добрый день', uz: 'Xayrli kun', en: 'Good afternoon' },
  'greet.evening': { ru: 'Добрый вечер', uz: 'Xayrli kech', en: 'Good evening' },

  /* повтор */
  'repeat.none': { ru: 'Не повторять', uz: 'Takrorlanmaydi', en: "Don't repeat" },
  'repeat.daily': { ru: 'Каждый день', uz: 'Har kuni', en: 'Every day' },
  'repeat.weekdays': { ru: 'По будням', uz: 'Ish kunlari', en: 'Weekdays' },
  'repeat.weekly': { ru: 'Каждую неделю', uz: 'Har hafta', en: 'Every week' },
  'repeat.monthly': { ru: 'Каждый месяц', uz: 'Har oy', en: 'Every month' },

  /* приоритеты и матрица Эйзенхауэра */
  'priority.1': { ru: 'Срочно и важно', uz: 'Shoshilinch va muhim', en: 'Urgent & important' },
  'priority.2': { ru: 'Важно', uz: 'Muhim', en: 'Important' },
  'priority.3': { ru: 'Срочно', uz: 'Shoshilinch', en: 'Urgent' },
  'priority.4': { ru: 'Без приоритета', uz: 'Muhimliksiz', en: 'No priority' },
  'priority.other': { ru: 'Остальное', uz: 'Boshqalar', en: 'Other' },
  'quad.1.title': { ru: 'Срочно и важно', uz: 'Shoshilinch va muhim', en: 'Urgent & important' },
  'quad.1.hint': { ru: 'Сделать сейчас', uz: 'Hozir bajaring', en: 'Do it now' },
  'quad.2.title': { ru: 'Важно, не срочно', uz: 'Muhim, shoshilinch emas', en: 'Important, not urgent' },
  'quad.2.hint': { ru: 'Запланировать', uz: 'Rejalashtiring', en: 'Schedule it' },
  'quad.3.title': { ru: 'Срочно, не важно', uz: 'Shoshilinch, muhim emas', en: 'Urgent, not important' },
  'quad.3.hint': { ru: 'Сделать быстро', uz: 'Tez bajaring', en: 'Do it quickly' },
  'quad.4.title': { ru: 'Не срочно, не важно', uz: 'Shoshilinch ham, muhim ham emas', en: 'Neither urgent nor important' },
  'quad.4.hint': { ru: 'Отложить', uz: 'Keyinga qoldiring', en: 'Put it off' },

  /* уровни */
  'level.1': { ru: 'Новичок', uz: 'Yangi boshlovchi', en: 'Beginner' },
  'level.3': { ru: 'Ученик', uz: 'Oʻquvchi', en: 'Apprentice' },
  'level.5': { ru: 'Практик', uz: 'Amaliyotchi', en: 'Practitioner' },
  'level.8': { ru: 'Профи', uz: 'Professional', en: 'Pro' },
  'level.12': { ru: 'Мастер фокуса', uz: 'Fokus ustasi', en: 'Focus master' },
  'level.17': { ru: 'Гуру продуктивности', uz: 'Samaradorlik gurusi', en: 'Productivity guru' },
  'level.25': { ru: 'Легенда', uz: 'Afsona', en: 'Legend' },
  'level.short': { ru: 'УР.', uz: 'DAR.', en: 'LVL' },
  'level.label': { ru: 'Уровень {n}', uz: '{n}-daraja', en: 'Level {n}' },

  /* списки по умолчанию */
  'list.inbox': { ru: 'Входящие', uz: 'Kiruvchi', en: 'Inbox' },
  'list.work': { ru: 'Работа', uz: 'Ish', en: 'Work' },
  'list.personal': { ru: 'Личное', uz: 'Shaxsiy', en: 'Personal' },

  /* языки */
  'lang.system': { ru: 'Как в системе', uz: 'Tizim tili', en: 'System' },
  'lang.ru': { ru: 'Русский', uz: 'Русский', en: 'Русский' },
  'lang.uz': { ru: 'Oʻzbekcha', uz: 'Oʻzbekcha', en: 'Oʻzbekcha' },
  'lang.en': { ru: 'English', uz: 'English', en: 'English' },

  /* счётчики */
  'count.tasks': {
    ru: { one: '{count} задача', few: '{count} задачи', many: '{count} задач' },
    uz: { one: '{count} ta vazifa' },
    en: { one: '{count} task', other: '{count} tasks' },
  },
  'count.subtasks': {
    ru: { one: '{done}/{count} подзадача', few: '{done}/{count} подзадачи', many: '{done}/{count} подзадач' },
    uz: { one: '{done}/{count} kichik vazifa' },
    en: { one: '{done}/{count} subtask', other: '{done}/{count} subtasks' },
  },
} satisfies Record<string, Entry>;
