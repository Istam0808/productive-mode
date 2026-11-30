import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useDateTimePicker } from '@/components/DateTimePicker';
import { Icon3D } from '@/components/Icon3D';
import { Checkbox } from '@/components/TaskRow';
import { Button, Card, Chip, EmptyState, Row, SectionHeader } from '@/components/ui';
import { addDays, combine, dayKey, formatDayLabel, formatMinutes, makeTime, parseDay, timeOf } from '@/lib/dates';
import { uid } from '@/lib/id';
import { getPermission, requestPermission } from '@/lib/notifications';
import { repeatLabel } from '@/lib/parse';
import { draftChanges, type TaskDraft } from '@/lib/task-draft';
import type { Priority, Repeat } from '@/lib/types';
import { addTask, deleteTask, setTimerTask, toggleSubtask, toggleTask, updateTask } from '@/store/actions';
import { useNow } from '@/store/engine';
import { getData, useData, useT } from '@/store/store';
import { useToday } from '@/store/today';
import { font, priorityColor, QUADRANTS, useTheme } from '@/theme';

const REMINDERS: (number | null)[] = [0, 5, 15, 30, 60, 1440, null];
const REPEATS: Repeat[] = ['none', 'daily', 'weekdays', 'weekly', 'monthly'];

const TIMES = ['09:00', '13:00', '18:00', '21:00'];

export default function TaskEditor() {
  const params = useLocalSearchParams<{ id: string; due?: string; time?: string; priority?: string; list?: string }>();
  const t = useTheme();
  const tr = useT();
  const d = useData();
  const picker = useDateTimePicker();
  const nowMs = useNow(true, 30_000);
  const today = useToday();
  const isNew = params.id === 'new';
  const existing = isNew ? undefined : d.tasks.find((x) => x.id === params.id);

  // Черновик нужен только новой задаче. Существующая правится прямо в хранилище,
  // поэтому экран всегда видит её свежей (повтор, «отложить» из уведомления и т. п.).
  const [newDraft, setNewDraft] = useState<TaskDraft>(() => {
    const p = Number(params.priority);
    // время приходит из клетки расписания: «Неделя» → нажатие на 09:00
    const time = params.due && params.time && /^\d{2}:\d{2}$/.test(params.time) ? params.time : null;
    return {
      title: '',
      notes: '',
      listId: params.list || 'inbox',
      priority: (p >= 1 && p <= 4 ? p : 4) as Priority,
      dueDate: params.due || null,
      dueTime: time,
      reminder: time ? getData().settings.defaultReminder : null,
      repeat: 'none',
      subtasks: [],
      estimate: 0,
    };
  });
  const draft: TaskDraft = existing ?? newDraft;
  // название держим отдельно: пока поле пустое, в задаче остаётся последнее непустое
  const [title, setTitle] = useState(() => existing?.title ?? '');
  const [subText, setSubText] = useState('');
  const [notifOff, setNotifOff] = useState(false);

  useEffect(() => {
    void getPermission().then((p) => setNotifOff(!p.granted));
  }, []);

  if (!isNew && !existing) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Stack.Screen options={{ title: tr('screen.task') }} />
        <EmptyState icon="zoom" title={tr('task.notFound')} text={tr('task.notFoundText')} />
      </View>
    );
  }

  /** У существующей задачи изменения сохраняются сразу, у новой — по кнопке «Добавить». */
  const set = (patch: Partial<TaskDraft>) => {
    const changes = draftChanges(draft, patch, dayKey(), getData().settings.defaultReminder);
    if (!Object.keys(changes).length) return;
    // пишем только изменившиеся поля — устаревший снимок задачи не затрёт свежие данные
    if (existing) updateTask(existing.id, changes);
    else setNewDraft((prev) => ({ ...prev, ...changes }));
  };

  const changeTitle = (value: string) => {
    setTitle(value);
    const clean = value.trim();
    if (existing && clean && clean !== existing.title) updateTask(existing.id, { title: clean });
  };

  const save = () => {
    const clean = title.trim();
    if (isNew && clean) addTask({ ...newDraft, title: clean });
    router.back();
  };

  const remove = () =>
    Alert.alert(tr('task.delete.title'), title.trim() || existing?.title, [
      { text: tr('btn.cancel'), style: 'cancel' },
      {
        text: tr('btn.delete'),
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

  const reminderAt = draft.dueDate && draft.dueTime && draft.reminder !== null ? combine(draft.dueDate, draft.dueTime).getTime() - draft.reminder * 60_000 : null;
  const customDate = draft.dueDate && ![today, addDays(today, 1), addDays(today, 7)].includes(draft.dueDate);
  const customTime = draft.dueTime && !TIMES.includes(draft.dueTime);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Stack.Screen
        options={{
          title: isNew ? tr('btn.newTask') : tr('screen.task'),
          headerLeft: () =>
            isNew ? (
              <Pressable onPress={() => router.back()} hitSlop={10}>
                <Text style={{ color: t.sub, fontSize: 17 }}>{tr('btn.cancel')}</Text>
              </Pressable>
            ) : null,
          headerRight: () => (
            <Pressable onPress={save} hitSlop={10}>
              <Text style={{ color: t.primary, fontSize: 17, fontWeight: '700' }}>{isNew ? tr('btn.add') : tr('btn.done')}</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 8 }}>
          <Row gap={12} style={{ alignItems: 'flex-start' }}>
            {existing ? (
              <View style={{ paddingTop: 6 }}>
                <Checkbox done={existing.done} color={priorityColor(t, draft.priority)} onPress={() => toggleTask(existing.id)} />
              </View>
            ) : null}
            <TextInput
              value={title}
              onChangeText={changeTitle}
              placeholder={tr('task.titlePh')}
              placeholderTextColor={t.faint}
              autoFocus={isNew}
              multiline
              style={[styles.titleInput, { color: t.text }]}
            />
          </Row>
          <TextInput
            value={draft.notes}
            onChangeText={(notes) => set({ notes })}
            placeholder={tr('task.notesPh')}
            placeholderTextColor={t.faint}
            multiline
            style={[styles.notes, { color: t.sub }]}
          />
        </Card>

        <SectionHeader title={`${tr('task.subtasks')}${draft.subtasks.length ? ` · ${draft.subtasks.filter((s) => s.done).length}/${draft.subtasks.length}` : ''}`} />
        <Card style={{ gap: 4, paddingVertical: 8 }}>
          {draft.subtasks.map((s) => (
            <Row key={s.id} gap={12} style={styles.subRow}>
              <Checkbox
                done={s.done}
                size={20}
                color={t.primary}
                onPress={() => {
                  if (existing) toggleSubtask(existing.id, s.id);
                  else set({ subtasks: draft.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) });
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
              placeholder={tr('task.addSubtask')}
              placeholderTextColor={t.faint}
              onSubmitEditing={addSub}
              submitBehavior="submit"
              returnKeyType="done"
              style={[styles.subInput, { color: t.text }]}
            />
          </Row>
        </Card>

        <SectionHeader title={tr('task.due')} />
        <Card style={{ gap: 12 }}>
          <Row style={{ flexWrap: 'wrap' }}>
            <Chip label={tr('date.today')} icon="today-outline" selected={draft.dueDate === today} onPress={() => set({ dueDate: today })} />
            <Chip label={tr('date.tomorrow')} icon="sunny-outline" selected={draft.dueDate === addDays(today, 1)} onPress={() => set({ dueDate: addDays(today, 1) })} />
            <Chip label={tr('menu.nextWeek')} selected={draft.dueDate === addDays(today, 7)} onPress={() => set({ dueDate: addDays(today, 7) })} />
            <Chip
              label={customDate && draft.dueDate ? formatDayLabel(draft.dueDate, today) : tr('task.datePick')}
              icon="calendar-outline"
              selected={!!customDate}
              onPress={() => picker.open('date', draft.dueDate ? parseDay(draft.dueDate) : new Date(), (dt) => set({ dueDate: dayKey(dt) }))}
            />
            {draft.dueDate ? <Chip label={tr('date.noDate')} icon="close" onPress={() => set({ dueDate: null })} /> : null}
          </Row>
          <Row style={{ flexWrap: 'wrap' }}>
            {TIMES.map((tm) => (
              <Chip key={tm} small label={tm} selected={draft.dueTime === tm} onPress={() => set({ dueTime: draft.dueTime === tm ? null : tm })} />
            ))}
            <Chip
              small
              icon="time-outline"
              label={customTime && draft.dueTime ? draft.dueTime : tr('task.timePick')}
              selected={!!customTime}
              onPress={() => {
                const base = draft.dueTime ? combine(today, draft.dueTime) : new Date(Date.now() + 3600_000);
                picker.open('time', base, (dt) => set({ dueTime: timeOf(dt) }));
              }}
            />
            {draft.dueTime ? <Chip small label={tr('task.noTime')} icon="close" onPress={() => set({ dueTime: null })} /> : null}
          </Row>
        </Card>

        <SectionHeader title={tr('task.reminder')} />
        <Card style={{ gap: 10 }}>
          {draft.dueTime ? (
            <>
              <Row style={{ flexWrap: 'wrap' }}>
                {REMINDERS.map((r) => (
                  <Chip
                    key={String(r)}
                    small
                    label={
                      r === null
                        ? tr('rem.none')
                        : r === 0
                          ? tr('set.atTime')
                          : r === 60
                            ? tr('rem.hour')
                            : r === 1440
                              ? tr('rem.day')
                              : tr('set.before', { n: r })
                    }
                    icon={r === null ? 'notifications-off-outline' : undefined}
                    selected={draft.reminder === r}
                    onPress={() => set({ reminder: r })}
                  />
                ))}
              </Row>
              {reminderAt ? (
                <Text style={[styles.hint, { color: reminderAt < nowMs ? t.danger : t.success }]}>
                  {reminderAt < nowMs
                    ? tr('task.reminderPast')
                    : tr('task.reminderAt', {
                        day: formatDayLabel(dayKey(new Date(reminderAt)), today).toLowerCase(),
                        time: makeTime(new Date(reminderAt).getHours(), new Date(reminderAt).getMinutes()),
                      })}
                </Text>
              ) : null}
            </>
          ) : (
            <Text style={[styles.hint, { color: t.sub }]}>{tr('task.reminderHint')}</Text>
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
              <Ionicons name="alert-circle" size={18} color={t.warning} />
              <Text style={{ color: t.warning, fontWeight: '700', flex: 1 }}>{tr('task.notifOff')}</Text>
            </Pressable>
          ) : null}
        </Card>

        {draft.dueDate ? (
          <>
            <SectionHeader title={tr('task.repeat')} />
            <Row style={{ flexWrap: 'wrap' }}>
              {REPEATS.map((r) => (
                <Chip key={r} small label={repeatLabel(r)} icon={r === 'none' ? undefined : 'repeat'} selected={draft.repeat === r} onPress={() => set({ repeat: r })} />
              ))}
            </Row>
          </>
        ) : null}

        <SectionHeader title={tr('task.priority')} />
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
                <Icon3D name={q.icon} size={32} muted={!on} />
                <Text style={[styles.quadTitle, { color: on ? c : t.text }]}>{tr(`quad.${q.priority}.title`)}</Text>
                <Text style={[styles.quadHint, { color: t.sub }]}>{tr(`quad.${q.priority}.hint`)}</Text>
              </Pressable>
            );
          })}
        </View>

        <SectionHeader title={tr('tasks.view.list')} />
        <Row style={{ flexWrap: 'wrap' }}>
          {d.lists.map((l) => (
            <Chip key={l.id} label={l.name} image={l.icon} color={l.color} selected={draft.listId === l.id} onPress={() => set({ listId: l.id })} />
          ))}
        </Row>

        <SectionHeader title={tr('task.estimate')} />
        <Card style={styles.pomoCard}>
          <Pressable onPress={() => set({ estimate: Math.max(0, draft.estimate - 1) })} style={[styles.stepBtn, { backgroundColor: t.cardAlt }]}>
            <Ionicons name="remove" size={20} color={t.text} />
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            {draft.estimate ? (
              <View style={styles.pomoRow}>
                {Array.from({ length: Math.min(draft.estimate, 8) }, (_, i) => (
                  <Icon3D key={i} name={i < (existing?.pomodoros ?? 0) ? 'tick' : 'clock'} size={24} />
                ))}
              </View>
            ) : (
              <Text style={[styles.pomoValue, { color: t.text }]}>—</Text>
            )}
            <Text style={[styles.hint, { color: t.sub, textAlign: 'center' }]}>
              {draft.estimate
                ? `${draft.estimate} × ${tr('date.min', { n: getData().settings.focusMin })} = ${formatMinutes(draft.estimate * getData().settings.focusMin)}`
                : tr('task.estimateQ')}
              {existing?.pomodoros ? ` · ${tr('task.pomosDone', { n: existing.pomodoros })}` : ''}
            </Text>
          </View>
          <Pressable onPress={() => set({ estimate: Math.min(12, draft.estimate + 1) })} style={[styles.stepBtn, { backgroundColor: t.cardAlt }]}>
            <Ionicons name="add" size={20} color={t.text} />
          </Pressable>
        </Card>

        {existing ? (
          <View style={{ gap: 10, marginTop: 24 }}>
            <Button
              title={tr('task.startFocus')}
              icon="timer-outline"
              variant="secondary"
              onPress={() => {
                setTimerTask(existing.id);
                router.back();
                setTimeout(() => router.navigate('/focus'), 150);
              }}
            />
            <Button title={tr('task.deleteBtn')} icon="trash-outline" variant="danger" onPress={remove} />
            <Text style={[styles.created, { color: t.faint }]}>
              {tr('task.created', { when: formatDayLabel(dayKey(new Date(existing.createdAt)), today).toLowerCase() })}
              {existing?.completedAt ? tr('task.completed', { when: formatDayLabel(dayKey(new Date(existing.completedAt)), today).toLowerCase() }) : ''}
            </Text>
          </View>
        ) : (
          <Button title={tr('quick.add')} icon="add" onPress={save} disabled={!title.trim()} style={{ marginTop: 24 }} />
        )}
      </ScrollView>
      {picker.element}
    </View>
  );
}

const styles = StyleSheet.create({
  titleInput: { flex: 1, fontFamily: font.displaySemi, fontSize: 19, paddingVertical: 4, minHeight: 36 },
  notes: { fontSize: 15, minHeight: 40, lineHeight: 21 },
  subRow: { paddingHorizontal: 2, paddingVertical: 6 },
  subText: { flex: 1, fontSize: 15 },
  subInput: { flex: 1, fontSize: 15, paddingVertical: 2 },
  hint: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  warn: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 14 },
  quadGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  quad: { width: '48.5%', borderWidth: 1.5, borderRadius: 18, padding: 12, gap: 2 },
  quadTitle: { fontFamily: font.displaySemi, fontSize: 13.5 },
  quadHint: { fontSize: 12 },
  pomoCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pomoValue: { fontFamily: font.display, fontSize: 20, marginBottom: 2 },
  pomoRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5, marginBottom: 6 },
  created: { fontSize: 12, textAlign: 'center', marginTop: 4 },
});
