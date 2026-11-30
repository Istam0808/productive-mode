import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GlassButton } from '@/components/glass';
import { Icon3D } from '@/components/Icon3D';
import { ProgressRing } from '@/components/ProgressRing';
import { QuickAdd } from '@/components/QuickAdd';
import { Screen, ScreenHeader } from '@/components/Screen';
import { TaskRow } from '@/components/TaskRow';
import { Card, EmptyState, SectionHeader } from '@/components/ui';
import { tipAt } from '@/lib/achievements';
import { dayKey, diffDays, formatLongDate, formatMinutes, greeting } from '@/lib/dates';
import type { Glyph } from '@/lib/icons';
import { habitStreak, isScheduled, levelInfo, sortTasks } from '@/lib/logic';
import { moveOverdueToToday, toggleHabit } from '@/store/actions';
import { useNow } from '@/store/engine';
import { useData, useT } from '@/store/store';
import { elevation, font, radius, typeScale, useTheme } from '@/theme';

export default function TodayScreen() {
  const t = useTheme();
  const tr = useT();
  const d = useData();
  const [showDone, setShowDone] = useState(false);
  const today = dayKey();
  const now = useNow(d.timer.running);

  const lists = useMemo(() => Object.fromEntries(d.lists.map((l) => [l.id, l])), [d.lists]);
  const overdue = useMemo(() => d.tasks.filter((x) => !x.done && x.dueDate && x.dueDate < today).sort(sortTasks), [d.tasks, today]);
  const open = useMemo(() => d.tasks.filter((x) => !x.done && x.dueDate === today).sort(sortTasks), [d.tasks, today]);
  const done = useMemo(
    () =>
      d.tasks
        .filter((x) => x.done && x.completedAt && dayKey(new Date(x.completedAt)) === today)
        .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0)),
    [d.tasks, today],
  );
  const habits = d.habits.filter((h) => !h.archived && isScheduled(h, today));
  const habitsDone = habits.filter((h) => h.log[today]).length;
  const stat = d.daily[today] ?? { tasks: 0, focusMin: 0, habits: 0, sessions: 0 };
  const doneCount = stat.tasks;
  const total = doneCount + open.length + overdue.length;
  const progress = total ? doneCount / total : 0;
  const tip = tipAt(diffDays(today, '2026-01-01'));
  const level = levelInfo(d.xp);

  const message =
    total === 0
      ? tr('today.hint.empty')
      : progress >= 1
        ? tr('today.hint.allDone')
        : progress >= 0.5
          ? tr('today.hint.half')
          : doneCount > 0
            ? tr('today.hint.started')
            : tr('today.hint.frog');

  const timer = d.timer;
  const timerActive = timer.running || timer.paused;
  const left = timer.running ? Math.min(timer.remainingSec, Math.max(0, Math.ceil((timer.endsAt - now) / 1000))) : timer.remainingSec;
  const mmss = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;

  const stats: { icon: Glyph; color: string; value: string; label: string }[] = [
    { icon: 'timer-sand', color: '#EF4444', value: formatMinutes(stat.focusMin), label: tr('today.stat.focus') },
    { icon: 'fire', color: '#F97316', value: habits.length ? `${habitsDone}/${habits.length}` : '—', label: tr('today.stat.habits') },
    { icon: 'lightning-bolt', color: '#8B5CF6', value: String(d.xp), label: 'XP' },
  ];

  return (
    <Screen aurora="today">
      <ScreenHeader
        eyebrow={formatLongDate()}
        title={`${greeting()}${d.settings.name ? `, ${d.settings.name}` : ''}`}
        actions={
          <>
            <GlassButton icon="star" text={String(level.level)} onPress={() => router.push('/progress')} label={tr('today.levelA11y', { n: level.level })} />
            <GlassButton icon="settings-outline" onPress={() => router.push('/settings')} label={tr('screen.settings')} />
            <GlassButton
              icon="add"
              tint={t.primary}
              onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new', due: today } })}
              label={tr('btn.newTask')}
            />
          </>
        }
      />

      <Card style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroText}>
            <Text style={[typeScale.eyebrow, { color: t.sub }]}>{tr('today.plan')}</Text>
            <Text style={[typeScale.hero, { color: t.text }]}>
              {doneCount}
              <Text style={[styles.heroTotal, { color: t.faint }]}>/{total}</Text>
            </Text>
            <Text style={[styles.heroMsg, { color: t.sub }]}>{message}</Text>
          </View>
          <ProgressRing size={108} stroke={12} progress={progress} color={t.primary} gradient={t.accent} track={t.cardAlt}>
            <Text style={[styles.ringPct, { color: t.text }]}>{Math.round(progress * 100)}%</Text>
          </ProgressRing>
        </View>
        <View style={[styles.statsRow, { backgroundColor: t.cardAlt }]}>
          {stats.map((s, i) => (
            <View key={s.label} style={[styles.statCell, i > 0 && { borderLeftColor: t.border, borderLeftWidth: StyleSheet.hairlineWidth }]}>
              <View style={styles.statTop}>
                <Icon3D name={s.icon} color={s.color} size={22} />
                <Text style={[styles.statValue, { color: t.text }]} numberOfLines={1}>
                  {s.value}
                </Text>
              </View>
              <Text style={[styles.statLabel, { color: t.sub }]}>{s.label}</Text>
            </View>
          ))}
        </View>
      </Card>

      {timerActive ? (
        <Pressable
          onPress={() => router.navigate('/focus')}
          style={({ pressed }) => [styles.timerBanner, { backgroundColor: t.primary }, pressed && { transform: [{ scale: 0.98 }] }]}
        >
          <Icon3D name={timer.mode === 'focus' ? 'sprout' : 'coffee'} color={timer.mode === 'focus' ? '#22C55E' : '#F59E0B'} size={44} />
          <View style={{ flex: 1 }}>
            <Text style={styles.timerTitle}>{timer.mode === 'focus' ? tr('today.timer.focus') : tr('today.timer.break')}</Text>
            <Text style={styles.timerSub}>{timer.paused ? tr('today.timer.paused') : tr('today.timer.left')}</Text>
          </View>
          <Text style={styles.timerTime}>{mmss}</Text>
          <Ionicons name="chevron-forward" size={20} color="#ffffffcc" />
        </Pressable>
      ) : null}

      <View style={{ marginTop: 16 }}>
        <QuickAdd defaults={{ dueDate: today }} />
      </View>

      {overdue.length ? (
        <>
          <SectionHeader
            title={tr('today.overdue')}
            count={overdue.length}
            color={t.danger}
            right={
              <Pressable onPress={moveOverdueToToday} hitSlop={8}>
                <Text style={[styles.link, { color: t.primary }]}>{tr('menu.today')}</Text>
              </Pressable>
            }
          />
          {overdue.map((task) => (
            <TaskRow key={task.id} task={task} list={lists[task.listId]} />
          ))}
        </>
      ) : null}

      <SectionHeader title={tr('tab.today')} count={open.length} />
      {open.length ? (
        open.map((task) => <TaskRow key={task.id} task={task} list={lists[task.listId]} showDate={false} />)
      ) : (
        <Card>
          <EmptyState
            icon={doneCount ? 'party-popper' : 'weather-partly-cloudy'}
            color={doneCount ? '#F59E0B' : '#3B82F6'}
            title={doneCount ? tr('today.empty.doneTitle') : tr('today.empty.title')}
            text={doneCount ? tr('today.empty.doneText') : tr('today.empty.text')}
          />
        </Card>
      )}

      {habits.length ? (
        <>
          <SectionHeader
            title={tr('tab.habits')}
            count={habits.length - habitsDone}
            right={
              <Pressable onPress={() => router.navigate('/habits')} hitSlop={8}>
                <Text style={[styles.link, { color: t.primary }]}>{tr('btn.all')}</Text>
              </Pressable>
            }
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.habitScroll} contentContainerStyle={styles.habitRow}>
            {habits.map((h) => {
              const isDone = !!h.log[today];
              const streak = habitStreak(h, today);
              return (
                <Pressable
                  key={h.id}
                  onPress={() => toggleHabit(h.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isDone }}
                  accessibilityLabel={h.name}
                  style={({ pressed }) => [
                    styles.habit,
                    { backgroundColor: isDone ? h.color : t.card },
                    !isDone && elevation(t),
                    t.dark && !isDone && { borderColor: t.border, borderWidth: StyleSheet.hairlineWidth },
                    pressed && { transform: [{ scale: 0.96 }] },
                  ]}
                >
                  {isDone ? (
                    <View style={[styles.habitEmoji, { backgroundColor: '#ffffff33' }]}>
                      <MaterialCommunityIcons name={h.icon} size={22} color="#fff" />
                    </View>
                  ) : (
                    <Icon3D name={h.icon} color={h.color} size={40} />
                  )}
                  <Text style={[styles.habitName, { color: isDone ? '#fff' : t.text }]} numberOfLines={2}>
                    {h.name}
                  </Text>
                  <View style={styles.habitMeta}>
                    {isDone || streak ? (
                      <MaterialCommunityIcons name={isDone ? 'check-bold' : 'fire'} size={13} color={isDone ? '#ffffffd9' : '#F97316'} />
                    ) : null}
                    <Text style={[styles.habitStreak, { color: isDone ? '#ffffffd9' : t.sub }]}>
                      {isDone ? tr('habit.doneShort') : streak ? tr('habit.streakShort', { n: streak }) : tr('habit.mark')}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}

      {done.length ? (
        <>
          <SectionHeader
            title={tr('today.done')}
            count={done.length}
            color={t.success}
            right={
              <Pressable onPress={() => setShowDone((v) => !v)} hitSlop={8}>
                <Text style={[styles.link, { color: t.primary }]}>{showDone ? tr('btn.hide') : tr('btn.show')}</Text>
              </Pressable>
            }
          />
          {showDone ? done.map((task) => <TaskRow key={task.id} task={task} list={lists[task.listId]} showDate={false} compact />) : null}
        </>
      ) : null}

      <View style={[styles.tip, { backgroundColor: t.warningSoft }]}>
        <View style={styles.tipHead}>
          <Icon3D name="lightbulb-on" color="#F59E0B" size={24} />
          <Text style={[typeScale.eyebrow, { color: t.warning }]}>{tr('today.tip')}</Text>
        </View>
        <Text style={[styles.tipTitle, { color: t.text }]}>{tip.title}</Text>
        <Text style={[styles.tipText, { color: t.sub }]}>{tip.text}</Text>
      </View>
      <Text style={[styles.footer, { color: t.faint }]}>
        {open.length ? tr('today.footer.left', { count: open.length }) : tr('today.footer.hint')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, gap: 18, borderRadius: radius.xl },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroText: { flex: 1, gap: 4 },
  heroTotal: { fontFamily: font.display, fontSize: 28, letterSpacing: -1 },
  heroMsg: { fontSize: 14, lineHeight: 19, fontWeight: '500' },
  ringPct: { fontFamily: font.display, fontSize: 19, letterSpacing: -0.5 },
  statsRow: { flexDirection: 'row', borderRadius: radius.md, paddingVertical: 12 },
  statCell: { flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statValue: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 12, fontWeight: '600' },
  timerBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, borderRadius: radius.lg, padding: 14 },
  timerTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  timerSub: { color: '#ffffffcc', fontSize: 13, fontWeight: '500' },
  timerTime: { color: '#fff', fontFamily: font.display, fontSize: 20, fontVariant: ['tabular-nums'] },
  link: { fontSize: 15, fontWeight: '600' },
  habitScroll: { marginHorizontal: -20 },
  habitRow: { gap: 12, paddingHorizontal: 20, paddingBottom: 14, paddingTop: 2 },
  habit: { width: 132, padding: 14, borderRadius: radius.lg - 2, gap: 8 },
  habitEmoji: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  habitName: { fontSize: 14, fontWeight: '700', lineHeight: 18, minHeight: 36 },
  habitMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  habitStreak: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  tip: { gap: 6, marginTop: 20, borderRadius: radius.lg, padding: 18 },
  tipHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  tipTitle: { fontFamily: font.displaySemi, fontSize: 16, lineHeight: 21, marginTop: 2 },
  tipText: { fontSize: 14, lineHeight: 20 },
  footer: { fontSize: 12, textAlign: 'center', marginTop: 18 },
});
