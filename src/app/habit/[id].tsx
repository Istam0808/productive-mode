import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Heatmap } from '@/components/Charts';
import { useDateTimePicker } from '@/components/DateTimePicker';
import { Button, Card, Chip, EmptyState, Row, SectionHeader } from '@/components/ui';
import { combine, dayKey, timeOf, WEEK_ORDER, WEEKDAYS_SHORT } from '@/lib/dates';
import { bestStreak, completionRate, habitStreak } from '@/lib/logic';
import type { Habit } from '@/lib/types';
import { addHabit, deleteHabit, updateHabit } from '@/store/actions';
import { useData } from '@/store/store';
import { PALETTE, useTheme } from '@/theme';

type Draft = Pick<Habit, 'name' | 'emoji' | 'color' | 'days' | 'reminderTime'>;

const EMOJI = ['💧', '🏃', '📖', '🧘', '🌙', '📵', '🍎', '💪', '🚶', '🧠', '✍️', '🎸', '🇬🇧', '💊', '🛏️', '🧹', '💰', '🙏', '🥗', '🚭', '☀️', '📝', '🎯', '❤️'];
const ALL = [0, 1, 2, 3, 4, 5, 6];
const WORK = [1, 2, 3, 4, 5];
const WEEKEND = [0, 6];
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x));

export default function HabitEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const d = useData();
  const picker = useDateTimePicker();
  const isNew = id === 'new';
  const existing = isNew ? undefined : d.habits.find((h) => h.id === id);
  const [draft, setDraft] = useState<Draft>(() =>
    existing ? { ...existing } : { name: '', emoji: '💧', color: PALETTE[0], days: ALL, reminderTime: '09:00' },
  );

  if (!isNew && !existing) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <EmptyState emoji="🤷" title="Привычка не найдена" />
      </View>
    );
  }

  const set = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (existing) updateHabit(existing.id, next);
  };

  const save = () => {
    if (isNew && draft.name.trim()) addHabit({ ...draft, name: draft.name.trim() });
    router.back();
  };

  const toggleDay = (day: number) => {
    const days = draft.days.includes(day) ? draft.days.filter((x) => x !== day) : [...draft.days, day];
    if (days.length) set({ days });
  };

  const today = dayKey();
  const live = existing ? d.habits.find((h) => h.id === existing.id) ?? existing : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Stack.Screen
        options={{
          title: isNew ? 'Новая привычка' : 'Привычка',
          headerLeft: () =>
            isNew ? (
              <Pressable onPress={() => router.back()} hitSlop={10}>
                <Text style={{ color: t.sub, fontSize: 17 }}>Отмена</Text>
              </Pressable>
            ) : null,
          headerRight: () => (
            <Pressable onPress={save} hitSlop={10}>
              <Text style={{ color: t.primary, fontSize: 17, fontWeight: '700' }}>{isNew ? 'Создать' : 'Готово'}</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <Card style={styles.nameCard}>
          <View style={[styles.preview, { backgroundColor: `${draft.color}22` }]}>
            <Text style={{ fontSize: 30 }}>{draft.emoji}</Text>
          </View>
          <TextInput
            value={draft.name}
            onChangeText={(name) => set({ name })}
            placeholder="Например: Пить воду"
            placeholderTextColor={t.faint}
            autoFocus={isNew}
            style={[styles.nameInput, { color: t.text }]}
          />
        </Card>

        {live ? <Stats habit={live} today={today} /> : null}

        <SectionHeader title="Иконка" />
        <Card style={styles.emojiGrid}>
          {EMOJI.map((e) => (
            <Pressable key={e} onPress={() => set({ emoji: e })} style={[styles.emojiCell, draft.emoji === e && { backgroundColor: t.primarySoft }]}>
              <Text style={{ fontSize: 24 }}>{e}</Text>
            </Pressable>
          ))}
        </Card>

        <SectionHeader title="Цвет" />
        <Row gap={12} style={{ flexWrap: 'wrap', paddingHorizontal: 4 }}>
          {PALETTE.map((c) => (
            <Pressable key={c} onPress={() => set({ color: c })} style={[styles.color, { backgroundColor: c }, draft.color === c && { borderColor: t.text, borderWidth: 3 }]} />
          ))}
        </Row>

        <SectionHeader title="Дни" />
        <Card style={{ gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            {WEEK_ORDER.map((day) => {
              const on = draft.days.includes(day);
              return (
                <Pressable key={day} onPress={() => toggleDay(day)} style={[styles.day, { backgroundColor: on ? draft.color : t.cardAlt }]}>
                  <Text style={[styles.dayText, { color: on ? '#fff' : t.sub }]}>{WEEKDAYS_SHORT[day]}</Text>
                </Pressable>
              );
            })}
          </Row>
          <Row>
            <Chip small label="Каждый день" selected={same(draft.days, ALL)} onPress={() => set({ days: ALL })} />
            <Chip small label="Будни" selected={same(draft.days, WORK)} onPress={() => set({ days: WORK })} />
            <Chip small label="Выходные" selected={same(draft.days, WEEKEND)} onPress={() => set({ days: WEEKEND })} />
          </Row>
        </Card>

        <SectionHeader title="Напоминание" />
        <Card style={{ gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={[styles.label, { color: t.text }]}>Пуш-уведомление</Text>
            <Switch
              value={!!draft.reminderTime}
              onValueChange={(v) => set({ reminderTime: v ? draft.reminderTime ?? '09:00' : null })}
              trackColor={{ true: t.primary, false: t.cardAlt }} thumbColor="#FFFFFF"
            />
          </Row>
          {draft.reminderTime ? (
            <Row style={{ flexWrap: 'wrap' }}>
              {['07:00', '09:00', '13:00', '20:00', '22:00'].map((tm) => (
                <Chip key={tm} small label={tm} selected={draft.reminderTime === tm} onPress={() => set({ reminderTime: tm })} />
              ))}
              <Chip
                small
                icon="time-outline"
                label="Другое…"
                onPress={() => picker.open('time', combine(today, draft.reminderTime), (dt) => set({ reminderTime: timeOf(dt) }))}
              />
            </Row>
          ) : null}
          <Text style={[styles.hint, { color: t.sub }]}>
            {draft.reminderTime ? `Каждый выбранный день в ${draft.reminderTime}, если привычка ещё не отмечена.` : 'Без напоминания'}
          </Text>
        </Card>

        {existing ? (
          <Button
            title="Удалить привычку"
            icon="trash-outline"
            variant="danger"
            style={{ marginTop: 24 }}
            onPress={() =>
              Alert.alert('Удалить привычку?', 'История и серия будут удалены. Это нельзя отменить.', [
                { text: 'Отмена', style: 'cancel' },
                {
                  text: 'Удалить',
                  style: 'destructive',
                  onPress: () => {
                    router.back();
                    setTimeout(() => deleteHabit(existing.id), 250);
                  },
                },
              ])
            }
          />
        ) : (
          <Button title="Создать привычку" icon="add" onPress={save} disabled={!draft.name.trim()} style={{ marginTop: 24 }} />
        )}
      </ScrollView>
      {picker.element}
    </View>
  );
}

function Stats({ habit, today }: { habit: Habit; today: string }) {
  const t = useTheme();
  const items = [
    { label: 'текущая серия', value: `🔥 ${habitStreak(habit, today)}` },
    { label: 'лучшая серия', value: `🏆 ${bestStreak(habit, today)}` },
    { label: 'за 30 дней', value: `${Math.round(completionRate(habit, today) * 100)}%` },
  ];
  return (
    <>
      <SectionHeader title="Статистика" />
      <Card style={{ gap: 16 }}>
        <Row style={{ justifyContent: 'space-around' }}>
          {items.map((x) => (
            <View key={x.label} style={{ alignItems: 'center' }}>
              <Text style={[styles.statValue, { color: t.text }]}>{x.value}</Text>
              <Text style={[styles.hint, { color: t.sub }]}>{x.label}</Text>
            </View>
          ))}
        </Row>
        <Heatmap today={today} weeks={15} color={habit.color} value={(k) => (habit.log[k] ? 1 : 0)} />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  nameCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  preview: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  nameInput: { flex: 1, fontSize: 20, fontWeight: '700', paddingVertical: 8 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 10 },
  emojiCell: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  color: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: 'transparent' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 13, fontWeight: '700' },
  label: { fontSize: 16, fontWeight: '600' },
  hint: { fontSize: 13, lineHeight: 18 },
  statValue: { fontSize: 20, fontWeight: '800' },
});
