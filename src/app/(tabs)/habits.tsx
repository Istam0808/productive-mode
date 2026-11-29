import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, EmptyState, IconButton, ProgressBar, SectionHeader } from '@/components/ui';
import { addDays, dayKey, parseDay, WEEKDAYS_SHORT } from '@/lib/dates';
import { bestStreak, canFreezeYesterday, habitStreak, isScheduled } from '@/lib/logic';
import type { Habit } from '@/lib/types';
import { addHabit, freezeYesterday, toggleHabit, type NewHabit } from '@/store/actions';
import { useData } from '@/store/store';
import { useTheme } from '@/theme';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const HABIT_TEMPLATES: NewHabit[] = [
  { name: 'Пить воду', emoji: '💧', color: '#3B82F6', days: EVERY_DAY, reminderTime: '11:00' },
  { name: 'Зарядка', emoji: '🏃', color: '#10B981', days: EVERY_DAY, reminderTime: '08:00' },
  { name: 'Читать 20 минут', emoji: '📖', color: '#F59E0B', days: EVERY_DAY, reminderTime: '21:00' },
  { name: 'Медитация', emoji: '🧘', color: '#8B5CF6', days: EVERY_DAY, reminderTime: '08:30' },
  { name: 'Лечь до 23:00', emoji: '🌙', color: '#6C5CE7', days: EVERY_DAY, reminderTime: '22:30' },
  { name: 'Без соцсетей вечером', emoji: '📵', color: '#EF4444', days: EVERY_DAY, reminderTime: '20:00' },
  { name: 'Учить английский', emoji: '🇬🇧', color: '#14B8A6', days: [1, 2, 3, 4, 5], reminderTime: '19:00' },
  { name: 'Дневник благодарности', emoji: '📝', color: '#EC4899', days: EVERY_DAY, reminderTime: '22:00' },
];

export default function HabitsScreen() {
  const t = useTheme();
  const d = useData();
  const insets = useSafeAreaInsets();
  const today = dayKey();
  const habits = d.habits.filter((h) => !h.archived);
  const scheduledToday = habits.filter((h) => isScheduled(h, today));
  const doneToday = scheduledToday.filter((h) => h.log[today]).length;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const ideas = HABIT_TEMPLATES.filter((tpl) => !habits.some((h) => h.name === tpl.name));

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 110 }}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: t.text }]}>Привычки</Text>
          <IconButton icon="add" bg={t.primarySoft} color={t.primary} onPress={() => router.push('/habit/new')} label="Новая привычка" />
        </View>

        {habits.length ? (
          <Card style={{ gap: 10 }}>
            <View style={styles.summaryRow}>
              <Text style={[styles.summary, { color: t.text }]}>
                Сегодня: {doneToday} из {scheduledToday.length}
              </Text>
              <Text style={[styles.freezes, { color: t.sub }]}>🧊 {d.freezes}</Text>
            </View>
            <ProgressBar progress={scheduledToday.length ? doneToday / scheduledToday.length : 0} color={t.success} />
          </Card>
        ) : null}

        {habits.map((h) => (
          <HabitCard key={h.id} habit={h} days={days} today={today} freezes={d.freezes} />
        ))}

        {!habits.length ? (
          <EmptyState
            emoji="🌱"
            title="Привычки строят жизнь"
            text="Отмечай каждый день и не разрывай цепочку. Выбери идею ниже или создай свою — напоминание придёт в нужное время."
          />
        ) : null}

        {ideas.length ? (
          <>
            <SectionHeader title="Идеи привычек" />
            <View style={styles.ideas}>
              {ideas.map((tpl) => (
                <Pressable
                  key={tpl.name}
                  onPress={() => addHabit(tpl)}
                  style={({ pressed }) => [styles.idea, { backgroundColor: t.card, borderColor: t.border, opacity: pressed ? 0.7 : 1 }]}
                >
                  <Text style={{ fontSize: 18 }}>{tpl.emoji}</Text>
                  <Text style={[styles.ideaText, { color: t.text }]}>{tpl.name}</Text>
                  <Ionicons name="add" size={16} color={t.primary} />
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function HabitCard({ habit: h, days, today, freezes }: { habit: Habit; days: string[]; today: string; freezes: number }) {
  const t = useTheme();
  const doneToday = !!h.log[today];
  const streak = habitStreak(h, today);
  const best = bestStreak(h, today);
  const canFreeze = freezes > 0 && canFreezeYesterday(h, today);

  return (
    <Card style={{ marginTop: 12, gap: 12 }}>
      <View style={styles.cardTop}>
        <Pressable onPress={() => router.push(`/habit/${h.id}`)} style={styles.cardInfo}>
          <View style={[styles.emoji, { backgroundColor: `${h.color}22` }]}>
            <Text style={{ fontSize: 24 }}>{h.emoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
              {h.name}
            </Text>
            <Text style={[styles.meta, { color: t.sub }]}>
              🔥 {streak} · лучшая {best}
              {h.reminderTime ? ` · ⏰ ${h.reminderTime}` : ''}
            </Text>
          </View>
        </Pressable>
        <Pressable
          onPress={() => toggleHabit(h.id)}
          hitSlop={8}
          accessibilityLabel={doneToday ? 'Снять отметку' : 'Отметить выполнение'}
          style={[styles.check, { borderColor: h.color, backgroundColor: doneToday ? h.color : 'transparent' }]}
        >
          <Ionicons name="checkmark" size={26} color={doneToday ? '#fff' : h.color} />
        </Pressable>
      </View>

      <View style={styles.week}>
        {days.map((k) => {
          const done = !!h.log[k];
          const frozen = !!h.frozen[k];
          const planned = isScheduled(h, k);
          const isToday = k === today;
          return (
            <Pressable key={k} onPress={() => toggleHabit(h.id, k)} style={styles.dayCol} hitSlop={4}>
              <Text style={[styles.dayLabel, { color: isToday ? t.primary : t.faint }]}>{WEEKDAYS_SHORT[parseDay(k).getDay()]}</Text>
              <View
                style={[
                  styles.dayDot,
                  {
                    backgroundColor: done ? h.color : frozen ? t.infoSoft : planned ? t.cardAlt : 'transparent',
                    borderColor: isToday ? t.primary : 'transparent',
                  },
                ]}
              >
                {done ? (
                  <Ionicons name="checkmark" size={15} color="#fff" />
                ) : frozen ? (
                  <Text style={{ fontSize: 12 }}>🧊</Text>
                ) : (
                  <Text style={[styles.dayNum, { color: planned ? t.sub : t.faint }]}>{parseDay(k).getDate()}</Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>

      {canFreeze ? (
        <Pressable onPress={() => freezeYesterday(h.id)} style={[styles.freeze, { backgroundColor: t.infoSoft }]}>
          <Text style={[styles.freezeText, { color: t.info }]}>🧊 Вчера пропущено — спасти серию заморозкой (осталось {freezes})</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summary: { fontSize: 16, fontWeight: '700' },
  freezes: { fontSize: 14, fontWeight: '600' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  emoji: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16.5, fontWeight: '700' },
  meta: { fontSize: 13, fontWeight: '500', marginTop: 2 },
  check: { width: 48, height: 48, borderRadius: 24, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCol: { alignItems: 'center', gap: 4 },
  dayLabel: { fontSize: 11, fontWeight: '700' },
  dayDot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  dayNum: { fontSize: 12, fontWeight: '600' },
  freeze: { padding: 10, borderRadius: 12 },
  freezeText: { fontSize: 13, fontWeight: '600' },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, borderWidth: 1 },
  ideaText: { fontSize: 14, fontWeight: '600' },
});
