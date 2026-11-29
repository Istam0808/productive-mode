import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useDateTimePicker } from '@/components/DateTimePicker';
import { Checkbox } from '@/components/TaskRow';
import { Button, Card, Chip, EmptyState, Row, SectionHeader } from '@/components/ui';
import { addDays, combine, dayKey, formatDayLabel, formatMinutes, makeTime, parseDay, timeOf } from '@/lib/dates';
import { uid } from '@/lib/id';
import { getPermission, requestPermission } from '@/lib/notifications';
import { REPEAT_LABEL } from '@/lib/parse';
import type { Priority, Repeat, Task } from '@/lib/types';
import { addTask, deleteTask, setTimerTask, toggleSubtask, toggleTask, updateTask } from '@/store/actions';
import { getData, useData } from '@/store/store';
import { priorityColor, QUADRANTS, useTheme } from '@/theme';

type Draft = Pick<Task, 'title' | 'notes' | 'listId' | 'priority' | 'dueDate' | 'dueTime' | 'reminder' | 'repeat' | 'subtasks' | 'estimate'>;

const REMINDERS: { label: string; value: number | null }[] = [
  { label: 'В момент', value: 0 },
  { label: 'За 5 мин', value: 5 },
  { label: 'За 15 мин', value: 15 },
  { label: 'За 30 мин', value: 30 },
  { label: 'За 1 час', value: 60 },
  { label: 'За 1 день', value: 1440 },
  { label: 'Нет', value: null },
];

const TIMES = ['09:00', '13:00', '18:00', '21:00'];

export default function TaskEditor() {
  const params = useLocalSearchParams<{ id: string; due?: string; priority?: string; list?: string }>();
  const t = useTheme();
  const d = useData();
  const picker = useDateTimePicker();
  const isNew = params.id === 'new';
  const existing = isNew ? undefined : d.tasks.find((x) => x.id === params.id);

  const [draft, setDraft] = useState<Draft>(() => {
    if (existing) return { ...existing };
    const p = Number(params.priority);
    return {
      title: '',
      notes: '',
      listId: params.list || 'inbox',
      priority: (p >= 1 && p <= 4 ? p : 4) as Priority,
      dueDate: params.due || null,
      dueTime: null,
      reminder: null,
      repeat: 'none',
      subtasks: [],
      estimate: 0,
    };
  });
  const [subText, setSubText] = useState('');
  const [notifOff, setNotifOff] = useState(false);

  useEffect(() => {
    void getPermission().then((p) => setNotifOff(!p.granted));
  }, []);

  if (!isNew && !existing) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Stack.Screen options={{ title: 'Задача' }} />
        <EmptyState emoji="🤷" title="Задача не найдена" text="Возможно, она уже удалена." />
      </View>
    );
  }

  /** У существующей задачи изменения сохраняются сразу, у новой — по кнопке «Добавить». */
  const set = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    if (next.dueTime && !next.dueDate) next.dueDate = dayKey();
    if (!next.dueDate) {
      next.dueTime = null;
      next.repeat = 'none';
    }
    if (!next.dueTime) next.reminder = null;
    else if (patch.dueTime && draft.dueTime === null && next.reminder === null) next.reminder = getData().settings.defaultReminder;
    setDraft(next);
    if (existing) updateTask(existing.id, next);
  };

  const save = () => {
    if (isNew) {
      if (draft.title.trim()) addTask({ ...draft, title: draft.title.trim() });
    } else if (existing && !draft.title.trim()) {
      updateTask(existing.id, { title: existing.title });
    }
    router.back();
  };

  const remove = () =>
    Alert.alert('Удалить задачу?', draft.title, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => {
          router.back();
          if (existing) setTimeout(() => deleteTask(existing.id), 250);
        },
      },
    ]);

  const addSub = () => {
    const title = subText.trim();
    if (!title) return;
    set({ subtasks: [...draft.subtasks, { id: uid(), title, done: false }] });
    setSubText('');
  };

  const today = dayKey();
  const reminderAt = draft.dueDate && draft.dueTime && draft.reminder !== null ? combine(draft.dueDate, draft.dueTime).getTime() - draft.reminder * 60_000 : null;
  const live = existing ? d.tasks.find((x) => x.id === existing.id) ?? existing : undefined;
  const customDate = draft.dueDate && ![today, addDays(today, 1), addDays(today, 7)].includes(draft.dueDate);
  const customTime = draft.dueTime && !TIMES.includes(draft.dueTime);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Stack.Screen
        options={{
          title: isNew ? 'Новая задача' : 'Задача',
          headerLeft: () =>
            isNew ? (
              <Pressable onPress={() => router.back()} hitSlop={10}>
                <Text style={{ color: t.sub, fontSize: 17 }}>Отмена</Text>
              </Pressable>
            ) : null,
          headerRight: () => (
            <Pressable onPress={save} hitSlop={10}>
              <Text style={{ color: t.primary, fontSize: 17, fontWeight: '700' }}>{isNew ? 'Добавить' : 'Готово'}</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 8 }}>
          <Row gap={12} style={{ alignItems: 'flex-start' }}>
            {live ? (
              <View style={{ paddingTop: 6 }}>
                <Checkbox done={live.done} color={priorityColor(t, draft.priority)} onPress={() => toggleTask(live.id)} />
              </View>
            ) : null}
            <TextInput
              value={draft.title}
              onChangeText={(title) => set({ title })}
              placeholder="Что нужно сделать?"
              placeholderTextColor={t.faint}
              autoFocus={isNew}
              multiline
              style={[styles.titleInput, { color: t.text }]}
            />
          </Row>
          <TextInput
            value={draft.notes}
            onChangeText={(notes) => set({ notes })}
            placeholder="Заметки"
            placeholderTextColor={t.faint}
            multiline
            style={[styles.notes, { color: t.sub }]}
          />
        </Card>

        <SectionHeader title={`Подзадачи${draft.subtasks.length ? ` · ${draft.subtasks.filter((s) => s.done).length}/${draft.subtasks.length}` : ''}`} />
        <Card style={{ gap: 4, paddingVertical: 8 }}>
          {draft.subtasks.map((s) => (
            <Row key={s.id} gap={12} style={styles.subRow}>
              <Checkbox
                done={s.done}
                size={20}
                color={t.primary}
                onPress={() => {
                  if (existing) {
                    toggleSubtask(existing.id, s.id);
                    setDraft((p) => ({ ...p, subtasks: p.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) }));
                  } else set({ subtasks: draft.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) });
                }}
              />
              <Text style={[styles.subText, { color: s.done ? t.faint : t.text }, s.done && { textDecorationLine: 'line-through' }]}>{s.title}</Text>
              <Pressable onPress={() => set({ subtasks: draft.subtasks.filter((x) => x.id !== s.id) })} hitSlop={8}>
                <Ionicons name="close" size={18} color={t.faint} />
              </Pressable>
            </Row>
          ))}
          <Row gap={12} style={styles.subRow}>
            <Ionicons name="add" size={20} color={t.primary} />
            <TextInput
              value={subText}
              onChangeText={setSubText}
              placeholder="Добавить подзадачу"
              placeholderTextColor={t.faint}
              onSubmitEditing={addSub}
              submitBehavior="submit"
              returnKeyType="done"
              style={[styles.subInput, { color: t.text }]}
            />
          </Row>
        </Card>

        <SectionHeader title="Срок" />
        <Card style={{ gap: 12 }}>
          <Row style={{ flexWrap: 'wrap' }}>
            <Chip label="Сегодня" icon="today-outline" selected={draft.dueDate === today} onPress={() => set({ dueDate: today })} />
            <Chip label="Завтра" icon="sunny-outline" selected={draft.dueDate === addDays(today, 1)} onPress={() => set({ dueDate: addDays(today, 1) })} />
            <Chip label="Через неделю" selected={draft.dueDate === addDays(today, 7)} onPress={() => set({ dueDate: addDays(today, 7) })} />
            <Chip
              label={customDate && draft.dueDate ? formatDayLabel(draft.dueDate, today) : 'Дата…'}
              icon="calendar-outline"
              selected={!!customDate}
              onPress={() => picker.open('date', draft.dueDate ? parseDay(draft.dueDate) : new Date(), (dt) => set({ dueDate: dayKey(dt) }))}
            />
            {draft.dueDate ? <Chip label="Без даты" icon="close" onPress={() => set({ dueDate: null })} /> : null}
          </Row>
          <Row style={{ flexWrap: 'wrap' }}>
            {TIMES.map((tm) => (
              <Chip key={tm} small label={tm} selected={draft.dueTime === tm} onPress={() => set({ dueTime: draft.dueTime === tm ? null : tm })} />
            ))}
            <Chip
              small
              icon="time-outline"
              label={customTime && draft.dueTime ? draft.dueTime : 'Время…'}
              selected={!!customTime}
              onPress={() => {
                const base = draft.dueTime ? combine(today, draft.dueTime) : new Date(Date.now() + 3600_000);
                picker.open('time', base, (dt) => set({ dueTime: timeOf(dt) }));
              }}
            />
            {draft.dueTime ? <Chip small label="Без времени" icon="close" onPress={() => set({ dueTime: null })} /> : null}
          </Row>
        </Card>

        <SectionHeader title="Напоминание" />
        <Card style={{ gap: 10 }}>
          {draft.dueTime ? (
            <>
              <Row style={{ flexWrap: 'wrap' }}>
                {REMINDERS.map((r) => (
                  <Chip key={r.label} small label={r.label} icon={r.value === null ? 'notifications-off-outline' : undefined} selected={draft.reminder === r.value} onPress={() => set({ reminder: r.value })} />
                ))}
              </Row>
              {reminderAt ? (
                <Text style={[styles.hint, { color: reminderAt < Date.now() ? t.danger : t.success }]}>
                  {reminderAt < Date.now()
                    ? 'Время напоминания уже прошло'
                    : `🔔 Уведомление: ${formatDayLabel(dayKey(new Date(reminderAt)), today).toLowerCase()} в ${makeTime(new Date(reminderAt).getHours(), new Date(reminderAt).getMinutes())}`}
                </Text>
              ) : null}
            </>
          ) : (
            <Text style={[styles.hint, { color: t.sub }]}>Укажи время выше — и мы пришлём пуш-уведомление в нужный момент.</Text>
          )}
          {notifOff && draft.reminder !== null ? (
            <Pressable
              onPress={async () => {
                const ok = await requestPermission();
                if (!ok) void Linking.openSettings();
                setNotifOff(!ok);
              }}
              style={[styles.warn, { backgroundColor: t.warningSoft }]}
            >
              <Text style={{ color: t.warning, fontWeight: '700' }}>⚠️ Уведомления выключены — нажми, чтобы включить</Text>
            </Pressable>
          ) : null}
        </Card>

        {draft.dueDate ? (
          <>
            <SectionHeader title="Повтор" />
            <Row style={{ flexWrap: 'wrap' }}>
              {(Object.keys(REPEAT_LABEL) as Repeat[]).map((r) => (
                <Chip key={r} small label={REPEAT_LABEL[r]} icon={r === 'none' ? undefined : 'repeat'} selected={draft.repeat === r} onPress={() => set({ repeat: r })} />
              ))}
            </Row>
          </>
        ) : null}

        <SectionHeader title="Приоритет · матрица Эйзенхауэра" />
        <View style={styles.quadGrid}>
          {QUADRANTS.map((q) => {
            const c = priorityColor(t, q.priority);
            const on = draft.priority === q.priority;
            return (
              <Pressable
                key={q.priority}
                onPress={() => set({ priority: q.priority })}
                style={[styles.quad, { borderColor: on ? c : t.border, backgroundColor: on ? `${c}1c` : t.card }]}
              >
                <Text style={{ fontSize: 18 }}>{q.emoji}</Text>
                <Text style={[styles.quadTitle, { color: on ? c : t.text }]}>{q.title}</Text>
                <Text style={[styles.quadHint, { color: t.sub }]}>{q.hint}</Text>
              </Pressable>
            );
          })}
        </View>

        <SectionHeader title="Список" />
        <Row style={{ flexWrap: 'wrap' }}>
          {d.lists.map((l) => (
            <Chip key={l.id} label={`${l.emoji} ${l.name}`} color={l.color} selected={draft.listId === l.id} onPress={() => set({ listId: l.id })} />
          ))}
        </Row>

        <SectionHeader title="Оценка в помидорах" />
        <Card style={styles.pomoCard}>
          <Pressable onPress={() => set({ estimate: Math.max(0, draft.estimate - 1) })} style={[styles.stepBtn, { backgroundColor: t.cardAlt }]}>
            <Ionicons name="remove" size={20} color={t.text} />
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[styles.pomoValue, { color: t.text }]}>{draft.estimate ? '🍅'.repeat(Math.min(draft.estimate, 8)) : '—'}</Text>
            <Text style={[styles.hint, { color: t.sub }]}>
              {draft.estimate ? `${draft.estimate} × ${getData().settings.focusMin} мин = ${formatMinutes(draft.estimate * getData().settings.focusMin)}` : 'Сколько фокус-сессий займёт?'}
              {live?.pomodoros ? ` · сделано ${live.pomodoros}` : ''}
            </Text>
          </View>
          <Pressable onPress={() => set({ estimate: Math.min(12, draft.estimate + 1) })} style={[styles.stepBtn, { backgroundColor: t.cardAlt }]}>
            <Ionicons name="add" size={20} color={t.text} />
          </Pressable>
        </Card>

        {existing ? (
          <View style={{ gap: 10, marginTop: 24 }}>
            <Button
              title="Начать фокус по задаче"
              icon="timer-outline"
              variant="secondary"
              onPress={() => {
                setTimerTask(existing.id);
                router.back();
                setTimeout(() => router.navigate('/focus'), 150);
              }}
            />
            <Button title="Удалить задачу" icon="trash-outline" variant="danger" onPress={remove} />
            <Text style={[styles.created, { color: t.faint }]}>
              Создана {formatDayLabel(dayKey(new Date(existing.createdAt)), today).toLowerCase()}
              {live?.completedAt ? ` · выполнена ${formatDayLabel(dayKey(new Date(live.completedAt)), today).toLowerCase()}` : ''}
            </Text>
          </View>
        ) : (
          <Button title="Добавить задачу" icon="add" onPress={save} disabled={!draft.title.trim()} style={{ marginTop: 24 }} />
        )}
      </ScrollView>
      {picker.element}
    </View>
  );
}

const styles = StyleSheet.create({
  titleInput: { flex: 1, fontSize: 20, fontWeight: '700', paddingVertical: 4, minHeight: 36 },
  notes: { fontSize: 15, minHeight: 40, lineHeight: 21 },
  subRow: { paddingHorizontal: 2, paddingVertical: 6 },
  subText: { flex: 1, fontSize: 15 },
  subInput: { flex: 1, fontSize: 15, paddingVertical: 2 },
  hint: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  warn: { padding: 10, borderRadius: 12 },
  quadGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  quad: { width: '48.5%', borderWidth: 1.5, borderRadius: 16, padding: 12, gap: 2 },
  quadTitle: { fontSize: 14, fontWeight: '800' },
  quadHint: { fontSize: 12 },
  pomoCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pomoValue: { fontSize: 20, marginBottom: 2 },
  created: { fontSize: 12, textAlign: 'center', marginTop: 4 },
});
