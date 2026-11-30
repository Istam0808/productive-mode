import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassButton } from '@/components/glass';
import { Icon3D } from '@/components/Icon3D';
import { ProgressRing } from '@/components/ProgressRing';
import { Screen, ScreenHeader } from '@/components/Screen';
import { Card, EmptyState, SectionHeader } from '@/components/ui';
import { addDays, dayKey, parseDay, weekdayShort } from '@/lib/dates';
import { LANGS, translate, type StringKey } from '@/lib/i18n';
import { bestStreak, canFreezeYesterday, habitStreak, isScheduled } from '@/lib/logic';
import type { Habit } from '@/lib/types';
import { addHabit, freezeYesterday, toggleHabit, type NewHabit } from '@/store/actions';
import { useData, useT } from '@/store/store';
import { AURORA, font, radius, typeScale, useTheme } from '@/theme';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const HABIT_TEMPLATES: (Omit<NewHabit, 'name'> & { key: StringKey })[] = [
  { key: 'tpl.water', icon: 'water', color: '#3B82F6', days: EVERY_DAY, reminderTime: '11:00' },
  { key: 'tpl.workout', icon: 'run', color: '#10B981', days: EVERY_DAY, reminderTime: '08:00' },
  { key: 'tpl.read', icon: 'book-open-page-variant', color: '#F59E0B', days: EVERY_DAY, reminderTime: '21:00' },
  { key: 'tpl.meditate', icon: 'meditation', color: '#8B5CF6', days: EVERY_DAY, reminderTime: '08:30' },
  { key: 'tpl.sleep', icon: 'weather-night', color: '#6C5CE7', days: EVERY_DAY, reminderTime: '22:30' },
  { key: 'tpl.noSocial', icon: 'cellphone-off', color: '#EF4444', days: EVERY_DAY, reminderTime: '20:00' },
  { key: 'tpl.language', icon: 'translate', color: '#14B8A6', days: [1, 2, 3, 4, 5], reminderTime: '19:00' },
  { key: 'tpl.journal', icon: 'notebook-edit', color: '#EC4899', days: EVERY_DAY, reminderTime: '22:00' },
];

export default function HabitsScreen() {
  const t = useTheme();
  const tr = useT();
  const d = useData();
  const today = dayKey();
  const habits = d.habits.filter((h) => !h.archived);
  const scheduledToday = habits.filter((h) => isScheduled(h, today));
  const doneToday = scheduledToday.filter((h) => h.log[today]).length;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  // шаблон считается добавленным, если привычка называется так на любом из языков
  const ideas = HABIT_TEMPLATES.filter(({ key }) => !habits.some((h) => LANGS.some((l) => translate(l, key) === h.name))).map(
    ({ key, ...tpl }) => ({ ...tpl, name: tr(key) }),
  );

  const ratio = scheduledToday.length ? doneToday / scheduledToday.length : 0;
  const bestNow = habits.reduce((m, h) => Math.max(m, habitStreak(h, today)), 0);

  return (
    <Screen aurora="habits">
      <ScreenHeader
        eyebrow={habits.length ? `${tr('habits.count', { count: habits.length })} · ${tr('habits.freezes', { n: d.freezes })}` : tr('habits.chain')}
        title={tr('tab.habits')}
        actions={<GlassButton icon="add" tint={t.primary} onPress={() => router.push('/habit/new')} label={tr('btn.newHabit')} />}
      />

      {habits.length ? (
        <Card style={styles.summary}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[typeScale.eyebrow, { color: t.sub }]}>{tr('date.today')}</Text>
            <Text style={[typeScale.hero, { color: t.text }]}>
              {doneToday}
              <Text style={[styles.summaryTotal, { color: t.faint }]}>/{scheduledToday.length}</Text>
            </Text>
            <Text style={[styles.summaryText, { color: t.sub }]}>
              {ratio >= 1 ? tr('habits.allDone') : bestNow ? tr('habits.bestNow', { n: bestNow }) : tr('habits.first')}
            </Text>
          </View>
          <ProgressRing size={96} stroke={11} progress={ratio} color={AURORA.habits[0]} gradient={AURORA.habits[1]} track={t.cardAlt}>
            <Icon3D name={ratio >= 1 ? 'trophy' : 'fire'} color={ratio >= 1 ? '#F59E0B' : '#F97316'} size={44} />
          </ProgressRing>
        </Card>
      ) : null}

      {habits.map((h) => (
        <HabitCard key={h.id} habit={h} days={days} today={today} freezes={d.freezes} />
      ))}

      {!habits.length ? (
        <Card>
          <EmptyState
            icon="sprout"
            color="#22C55E"
            title={tr('habits.empty.title')}
            text={tr('habits.empty.text')}
          />
        </Card>
      ) : null}

      {ideas.length ? (
        <>
          <SectionHeader title={tr('habits.ideas')} />
          <View style={styles.ideas}>
            {ideas.map((tpl) => (
              <Pressable
                key={tpl.name}
                onPress={() => addHabit(tpl)}
                accessibilityRole="button"
                accessibilityLabel={tr('habits.addIdea', { name: tpl.name })}
                style={({ pressed }) => [styles.idea, { backgroundColor: t.card, borderColor: t.border }, pressed && { transform: [{ scale: 0.96 }] }]}
              >
                <Icon3D name={tpl.icon} color={tpl.color} size={26} />
                <Text style={[styles.ideaText, { color: t.text }]}>{tpl.name}</Text>
                <Ionicons name="add-circle" size={18} color={tpl.color} />
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function HabitCard({ habit: h, days, today, freezes }: { habit: Habit; days: string[]; today: string; freezes: number }) {
  const t = useTheme();
  const tr = useT();
  const doneToday = !!h.log[today];
  const streak = habitStreak(h, today);
  const best = bestStreak(h, today);
  const canFreeze = freezes > 0 && canFreezeYesterday(h, today);

  return (
    <Card style={styles.habitCard}>
      <View style={styles.cardTop}>
        <Pressable onPress={() => router.push(`/habit/${h.id}`)} style={styles.cardInfo}>
          <Icon3D name={h.icon} color={h.color} size={50} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
              {h.name}
            </Text>
            <View style={styles.metaRow}>
              <MaterialCommunityIcons name="fire" size={14} color="#F97316" />
              <Text style={[styles.meta, { color: t.sub }]}>
                {streak} · {tr('habits.best', { n: best })}
              </Text>
              {h.reminderTime ? (
                <>
                  <MaterialCommunityIcons name="alarm" size={14} color={t.sub} style={{ marginLeft: 6 }} />
                  <Text style={[styles.meta, { color: t.sub }]}>{h.reminderTime}</Text>
                </>
              ) : null}
            </View>
          </View>
        </Pressable>
        <Pressable
          onPress={() => toggleHabit(h.id)}
          hitSlop={8}
          accessibilityLabel={doneToday ? tr('habits.uncheck') : tr('habits.check')}
          style={({ pressed }) => [
            styles.check,
            { borderColor: h.color, backgroundColor: doneToday ? h.color : `${h.color}14` },
            doneToday && !t.dark && { shadowColor: h.color, shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
            pressed && { transform: [{ scale: 0.92 }] },
          ]}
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
              <Text style={[styles.dayLabel, { color: isToday ? t.primary : t.faint }]}>{weekdayShort(parseDay(k).getDay())}</Text>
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
                  <MaterialCommunityIcons name="snowflake" size={16} color={t.info} />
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
          <MaterialCommunityIcons name="snowflake" size={18} color={t.info} />
          <Text style={[styles.freezeText, { color: t.info }]}>{tr('habits.freezeOffer', { n: freezes })}</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20, borderRadius: radius.xl },
  summaryTotal: { fontFamily: font.display, fontSize: 28, letterSpacing: -1 },
  summaryText: { fontSize: 14, lineHeight: 19, fontWeight: '500' },
  habitCard: { marginTop: 14, gap: 16 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontFamily: font.displaySemi, fontSize: 16, lineHeight: 21 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  meta: { fontSize: 13, fontWeight: '500' },
  check: { width: 52, height: 52, borderRadius: 26, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCol: { alignItems: 'center', gap: 6 },
  dayLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  dayDot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  dayNum: { fontSize: 12.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  freeze: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.md },
  freezeText: { fontSize: 13, fontWeight: '600', lineHeight: 18, flex: 1 },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 7, paddingRight: 12, height: 42, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth },
  ideaText: { fontSize: 14, fontWeight: '600' },
});
