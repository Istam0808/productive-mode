import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Heatmap } from '@/components/Charts';
import { useDateTimePicker } from '@/components/DateTimePicker';
import { Icon3D } from '@/components/Icon3D';
import { Button, Card, Chip, EmptyState, Row, SectionHeader } from '@/components/ui';
import { combine, dayKey, timeOf, WEEK_ORDER, weekdayShort } from '@/lib/dates';
import { HABIT_ICONS, type Glyph } from '@/lib/icons';
import { bestStreak, completionRate, habitStreak } from '@/lib/logic';
import type { Habit } from '@/lib/types';
import { addHabit, deleteHabit, updateHabit } from '@/store/actions';
import { useData, useT } from '@/store/store';
import { font, PALETTE, useTheme } from '@/theme';

type Draft = Pick<Habit, 'name' | 'icon' | 'color' | 'days' | 'reminderTime'>;
const ALL = [0, 1, 2, 3, 4, 5, 6];
const WORK = [1, 2, 3, 4, 5];
const WEEKEND = [0, 6];
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x));

export default function HabitEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const tr = useT();
  const d = useData();
  const picker = useDateTimePicker();
  const isNew = id === 'new';
  const existing = isNew ? undefined : d.habits.find((h) => h.id === id);
  const [draft, setDraft] = useState<Draft>(() =>
    existing ? { ...existing } : { name: '', icon: 'water', color: PALETTE[0], days: ALL, reminderTime: '09:00' },
  );

  if (!isNew && !existing) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <EmptyState icon="file-question" color="#94A3B8" title={tr('habit.notFound')} />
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
          title: isNew ? tr('btn.newHabit') : tr('screen.habit'),
          headerLeft: () =>
            isNew ? (
              <Pressable onPress={() => router.back()} hitSlop={10}>
                <Text style={{ color: t.sub, fontSize: 17 }}>{tr('btn.cancel')}</Text>
              </Pressable>
            ) : null,
          headerRight: () => (
            <Pressable onPress={save} hitSlop={10}>
              <Text style={{ color: t.primary, fontSize: 17, fontWeight: '700' }}>{isNew ? tr('habit.create') : tr('btn.done')}</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <Card style={styles.nameCard}>
          <Icon3D name={draft.icon} color={draft.color} size={58} />
          <TextInput
            value={draft.name}
            onChangeText={(name) => set({ name })}
            placeholder={tr('habit.namePh')}
            placeholderTextColor={t.faint}
            autoFocus={isNew}
            style={[styles.nameInput, { color: t.text }]}
          />
        </Card>

        {live ? <Stats habit={live} today={today} /> : null}

        <SectionHeader title={tr('habit.icon')} />
        <Card style={styles.emojiGrid}>
          {HABIT_ICONS.map((e: Glyph) => (
            <Pressable
              key={e}
              onPress={() => set({ icon: e })}
              style={styles.emojiCell}
              accessibilityRole="button"
              accessibilityState={{ selected: draft.icon === e }}
            >
              <Icon3D name={e} color={draft.color} size={42} variant={draft.icon === e ? 'solid' : 'soft'} muted={draft.icon !== e} />
            </Pressable>
          ))}
        </Card>

        <SectionHeader title={tr('habit.color')} />
        <Row gap={12} style={{ flexWrap: 'wrap', paddingHorizontal: 4 }}>
          {PALETTE.map((c) => (
            <Pressable key={c} onPress={() => set({ color: c })} style={[styles.color, { backgroundColor: c }, draft.color === c && { borderColor: t.text, borderWidth: 3 }]} />
          ))}
        </Row>

        <SectionHeader title={tr('habit.days')} />
        <Card style={{ gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            {WEEK_ORDER.map((day) => {
              const on = draft.days.includes(day);
              return (
                <Pressable key={day} onPress={() => toggleDay(day)} style={[styles.day, { backgroundColor: on ? draft.color : t.cardAlt }]}>
                  <Text style={[styles.dayText, { color: on ? '#fff' : t.sub }]}>{weekdayShort(day)}</Text>
                </Pressable>
              );
            })}
          </Row>
          <Row>
            <Chip small label={tr('repeat.daily')} selected={same(draft.days, ALL)} onPress={() => set({ days: ALL })} />
            <Chip small label={tr('habit.workdays')} selected={same(draft.days, WORK)} onPress={() => set({ days: WORK })} />
            <Chip small label={tr('habit.weekend')} selected={same(draft.days, WEEKEND)} onPress={() => set({ days: WEEKEND })} />
          </Row>
        </Card>

        <SectionHeader title={tr('task.reminder')} />
        <Card style={{ gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={[styles.label, { color: t.text }]}>{tr('habit.push')}</Text>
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
                label={tr('habit.other')}
                onPress={() => picker.open('time', combine(today, draft.reminderTime), (dt) => set({ reminderTime: timeOf(dt) }))}
              />
            </Row>
          ) : null}
          <Text style={[styles.hint, { color: t.sub }]}>
            {draft.reminderTime ? tr('habit.reminderHint', { time: draft.reminderTime }) : tr('habit.noReminder')}
          </Text>
        </Card>

        {existing ? (
          <Button
            title={tr('habit.delete')}
            icon="trash-outline"
            variant="danger"
            style={{ marginTop: 24 }}
            onPress={() =>
              Alert.alert(tr('habit.delete.title'), tr('habit.delete.text'), [
                { text: tr('btn.cancel'), style: 'cancel' },
                {
                  text: tr('btn.delete'),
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
          <Button title={tr('habit.createBtn')} icon="add" onPress={save} disabled={!draft.name.trim()} style={{ marginTop: 24 }} />
        )}
      </ScrollView>
      {picker.element}
    </View>
  );
}

function Stats({ habit, today }: { habit: Habit; today: string }) {
  const t = useTheme();
  const tr = useT();
  const items: { label: string; value: string; icon?: Glyph; color?: string }[] = [
    { label: tr('habit.curStreak'), value: String(habitStreak(habit, today)), icon: 'fire', color: '#F97316' },
    { label: tr('progress.tile.best'), value: String(bestStreak(habit, today)), icon: 'trophy', color: '#F59E0B' },
    { label: tr('habit.last30'), value: `${Math.round(completionRate(habit, today) * 100)}%` },
  ];
  return (
    <>
      <SectionHeader title={tr('habit.stats')} />
      <Card style={{ gap: 16 }}>
        <Row style={{ justifyContent: 'space-around' }}>
          {items.map((x) => (
            <View key={x.label} style={{ alignItems: 'center' }}>
              <Row gap={4}>
                {x.icon ? <MaterialCommunityIcons name={x.icon} size={20} color={x.color} /> : null}
                <Text style={[styles.statValue, { color: t.text }]}>{x.value}</Text>
              </Row>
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
  nameInput: { flex: 1, fontFamily: font.displaySemi, fontSize: 19, paddingVertical: 8 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 14, justifyContent: 'space-between' },
  emojiCell: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  color: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: 'transparent' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 13, fontWeight: '700' },
  label: { fontSize: 16, fontWeight: '600' },
  hint: { fontSize: 13, lineHeight: 18 },
  statValue: { fontFamily: font.display, fontSize: 20 },
});
