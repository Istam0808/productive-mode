import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProgressRing } from '@/components/ProgressRing';
import { QuickAdd } from '@/components/QuickAdd';
import { TaskRow } from '@/components/TaskRow';
import { Card, EmptyState, IconButton, SectionHeader } from '@/components/ui';
import { TIPS } from '@/lib/achievements';
import { dayKey, formatLongDate, formatMinutes, greeting, plural } from '@/lib/dates';
import { habitStreak, isScheduled, levelInfo, sortTasks } from '@/lib/logic';
import { moveOverdueToToday, toggleHabit } from '@/store/actions';
import { useNow } from '@/store/engine';
import { useData } from '@/store/store';
import { useTheme } from '@/theme';

export default function TodayScreen() {
  const t = useTheme();
  const d = useData();
  const insets = useSafeAreaInsets();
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
  const tip = TIPS[Math.floor(Date.now() / 86_400_000) % TIPS.length];
  const level = levelInfo(d.xp);

  const message =
    total === 0
      ? 'Добавь задачи на сегодня — начни с трёх главных'
      : progress >= 1
        ? 'Все задачи закрыты. Ты великолепен! 🎉'
        : progress >= 0.5
          ? 'Больше половины позади — так держать!'
          : doneCount > 0
            ? 'Хорошее начало. Продолжай в том же темпе'
            : 'Начни с самой важной задачи — «съешь лягушку» 🐸';

  const timer = d.timer;
  const timerActive = timer.running || timer.paused;
  const left = timer.running ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : timer.remainingSec;
  const mmss = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 110 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.date, { color: t.sub }]}>{formatLongDate()}</Text>
            <Text style={[styles.greeting, { color: t.text }]} numberOfLines={1}>
              {greeting()}
              {d.settings.name ? `, ${d.settings.name}` : ''}
            </Text>
          </View>
          <Pressable onPress={() => router.navigate('/progress')} style={[styles.levelPill, { backgroundColor: t.primarySoft }]}>
            <Text style={[styles.levelText, { color: t.primary }]}>⭐ {level.level}</Text>
          </Pressable>
          <IconButton icon="settings-outline" onPress={() => router.push('/settings')} color={t.sub} label="Настройки" />
        </View>

        <Card style={styles.hero}>
          <ProgressRing size={88} stroke={9} progress={progress} color={t.success} track={t.cardAlt}>
            <Text style={[styles.ringNum, { color: t.text }]}>
              {doneCount}
              <Text style={{ color: t.faint, fontSize: 15 }}>/{total}</Text>
            </Text>
          </ProgressRing>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[styles.heroTitle, { color: t.text }]}>{message}</Text>
            <View style={styles.statsRow}>
              <Text style={[styles.stat, { color: t.sub }]}>🍅 {formatMinutes(stat.focusMin)}</Text>
              {habits.length ? (
                <Text style={[styles.stat, { color: t.sub }]}>
                  🔥 {habitsDone}/{habits.length}
                </Text>
              ) : null}
              <Text style={[styles.stat, { color: t.sub }]}>⚡ {d.xp} XP</Text>
            </View>
          </View>
        </Card>

        {timerActive ? (
          <Card onPress={() => router.navigate('/focus')} style={[styles.timerBanner, { backgroundColor: t.primary, borderColor: t.primary }]}>
            <Text style={{ fontSize: 26 }}>{timer.mode === 'focus' ? '🌱' : '☕️'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.timerTitle}>{timer.mode === 'focus' ? 'Идёт фокус-сессия' : 'Перерыв'}</Text>
              <Text style={styles.timerSub}>{timer.paused ? 'На паузе' : 'Осталось'} {mmss}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#fff" />
          </Card>
        ) : null}

        <View style={{ marginTop: 16 }}>
          <QuickAdd defaults={{ dueDate: today }} />
        </View>

        {overdue.length ? (
          <>
            <SectionHeader
              title={`Просрочено · ${overdue.length}`}
              color={t.danger}
              right={
                <Pressable onPress={moveOverdueToToday} hitSlop={8}>
                  <Text style={[styles.link, { color: t.primary }]}>Перенести на сегодня</Text>
                </Pressable>
              }
            />
            {overdue.map((task) => (
              <TaskRow key={task.id} task={task} list={lists[task.listId]} />
            ))}
          </>
        ) : null}

        <SectionHeader title={`Сегодня · ${open.length}`} />
        {open.length ? (
          open.map((task) => <TaskRow key={task.id} task={task} list={lists[task.listId]} showDate={false} />)
        ) : (
          <Card>
            <EmptyState
              emoji={doneCount ? '🎉' : '🌤️'}
              title={doneCount ? 'На сегодня всё сделано!' : 'План на день пуст'}
              text={doneCount ? 'Отдохни или загляни в «Задачи» — может, возьмёшь что-то из будущего' : 'Напиши задачу в поле выше: например, «Спортзал в 19:00 !2»'}
            />
          </Card>
        )}

        {habits.length ? (
          <>
            <SectionHeader
              title={`Привычки · ${habitsDone}/${habits.length}`}
              right={
                <Pressable onPress={() => router.navigate('/habits')} hitSlop={8}>
                  <Text style={[styles.link, { color: t.primary }]}>Все</Text>
                </Pressable>
              }
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {habits.map((h) => {
                const isDone = !!h.log[today];
                const streak = habitStreak(h, today);
                return (
                  <Pressable
                    key={h.id}
                    onPress={() => toggleHabit(h.id)}
                    style={({ pressed }) => [
                      styles.habit,
                      { backgroundColor: isDone ? h.color : t.card, borderColor: isDone ? h.color : t.border, opacity: pressed ? 0.8 : 1 },
                    ]}
                  >
                    <Text style={{ fontSize: 26 }}>{h.emoji}</Text>
                    <Text style={[styles.habitName, { color: isDone ? '#fff' : t.text }]} numberOfLines={1}>
                      {h.name}
                    </Text>
                    <Text style={[styles.habitStreak, { color: isDone ? '#ffffffcc' : t.sub }]}>
                      {isDone ? '✓ готово' : streak ? `🔥 ${streak}` : 'отметить'}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}

        {done.length ? (
          <>
            <SectionHeader
              title={`Выполнено · ${done.length}`}
              right={
                <Pressable onPress={() => setShowDone((v) => !v)} hitSlop={8}>
                  <Text style={[styles.link, { color: t.primary }]}>{showDone ? 'Скрыть' : 'Показать'}</Text>
                </Pressable>
              }
            />
            {showDone ? done.map((task) => <TaskRow key={task.id} task={task} list={lists[task.listId]} showDate={false} compact />) : null}
          </>
        ) : null}

        <Card style={[styles.tip, { backgroundColor: t.warningSoft, borderColor: 'transparent' }]}>
          <Text style={{ fontSize: 22 }}>💡</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.tipTitle, { color: t.text }]}>{tip.title}</Text>
            <Text style={[styles.tipText, { color: t.sub }]}>{tip.text}</Text>
          </View>
        </Card>
        <Text style={[styles.footer, { color: t.faint }]}>
          {open.length
            ? `Осталось ${open.length} ${plural(open.length, 'задача', 'задачи', 'задач')}. Удержание — открыть меню задачи`
            : 'Удерживай задачу, чтобы перенести или начать фокус'}
        </Text>
      </ScrollView>

      <Pressable
        onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new', due: today } })}
        style={({ pressed }) => [styles.fab, { backgroundColor: t.primary, opacity: pressed ? 0.85 : 1 }]}
        accessibilityLabel="Новая задача"
      >
        <Ionicons name="add" size={30} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  date: { fontSize: 14, fontWeight: '600' },
  greeting: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  levelPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  levelText: { fontWeight: '800', fontSize: 14 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringNum: { fontSize: 24, fontWeight: '800' },
  heroTitle: { fontSize: 16, fontWeight: '700', lineHeight: 21 },
  statsRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  stat: { fontSize: 13, fontWeight: '600' },
  timerBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  timerTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  timerSub: { color: '#ffffffcc', fontSize: 14, fontVariant: ['tabular-nums'] },
  link: { fontSize: 14, fontWeight: '600' },
  habit: { width: 112, padding: 12, borderRadius: 18, borderWidth: 1, gap: 4 },
  habitName: { fontSize: 14, fontWeight: '700' },
  habitStreak: { fontSize: 12, fontWeight: '600' },
  tip: { flexDirection: 'row', gap: 12, marginTop: 24 },
  tipTitle: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  tipText: { fontSize: 14, lineHeight: 19 },
  footer: { fontSize: 12, textAlign: 'center', marginTop: 16 },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6C5CE7',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
