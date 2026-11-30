import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlassButton, Segmented } from '@/components/glass';
import { Icon3D } from '@/components/Icon3D';
import { ProgressRing } from '@/components/ProgressRing';
import { Screen, ScreenHeader } from '@/components/Screen';
import { showActions } from '@/components/Sheet';
import { Button, Card, Row, SectionHeader, type IconName } from '@/components/ui';
import { dayKey, formatMinutes } from '@/lib/dates';
import { TREE_COLORS, TREE_ICONS, type Glyph } from '@/lib/icons';
import { sortTasks } from '@/lib/logic';
import type { TimerMode } from '@/lib/types';
import { adjustTimer, pauseTimer, setTimerMode, setTimerTask, skipBreak, startTimer, stopTimer } from '@/store/actions';
import { useNow } from '@/store/engine';
import { useData, useT } from '@/store/store';
import { font, typeScale, useTheme } from '@/theme';

const MODES = [
  { mode: 'focus', label: 'tab.focus' },
  { mode: 'short', label: 'today.timer.break' },
  { mode: 'long', label: 'focus.mode.long' },
] as const satisfies readonly { mode: TimerMode; label: string }[];

/** Растение растёт вместе с сессией: семечко → росток → листья → дерево. */
function plant(progress: number): Glyph {
  if (progress < 0.25) return 'seed';
  if (progress < 0.5) return 'sprout';
  if (progress < 0.8) return 'leaf';
  return 'tree';
}

function treeColor(tree: Glyph, success: boolean): string {
  if (!success) return '#9CA3AF';
  const i = TREE_ICONS.indexOf(tree);
  return TREE_COLORS[i >= 0 ? i : 0];
}

export default function FocusScreen() {
  const t = useTheme();
  const tr = useT();
  const d = useData();
  const timer = d.timer;
  const now = useNow(timer.running, 500);
  const active = timer.running || timer.paused;

  const remaining = timer.running ? Math.min(timer.remainingSec, Math.max(0, Math.ceil((timer.endsAt - now) / 1000))) : timer.paused ? timer.remainingSec : timer.durationSec;
  const progress = active ? 1 - remaining / timer.durationSec : 0;
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const isFocus = timer.mode === 'focus';
  const color = isFocus ? t.success : t.info;
  const color2 = isFocus ? '#3FA8FF' : t.accent;

  const task = timer.taskId ? d.tasks.find((x) => x.id === timer.taskId) : undefined;
  const today = dayKey();
  const todaySessions = useMemo(() => d.sessions.filter((s) => dayKey(new Date(s.endedAt)) === today), [d.sessions, today]);
  const trees = todaySessions.filter((s) => s.success);
  const stat = d.daily[today];
  const cycleDots = Math.max(1, d.settings.longEvery);
  const inCycle = d.focusCycle % cycleDots;

  const chooseTask = () => {
    const candidates = d.tasks
      .filter((x) => !x.done && (!x.dueDate || x.dueDate <= today))
      .sort(sortTasks)
      .slice(0, 7);
    showActions({
      title: tr('focus.chooseTitle'),
      actions: [
        ...candidates.map((x) => ({
          label: `${x.title}${x.pomodoros ? ` · ${tr('focus.pomos', { count: x.pomodoros })}` : ''}`,
          icon: (x.id === timer.taskId ? 'radio-button-on' : 'radio-button-off') as IconName,
          onPress: () => setTimerTask(x.id),
        })),
        { label: tr('focus.noTask'), icon: 'remove-circle-outline', onPress: () => setTimerTask(null) },
      ],
    });
  };

  const scale = isFocus ? 0.75 + progress * 0.55 : 1;

  return (
    <Screen aurora="focus">
      <ScreenHeader
        eyebrow={
          todaySessions.length
            ? `${tr('date.today')} · ${tr('focus.trees', { count: trees.length })} · ${formatMinutes(stat?.focusMin ?? 0)}`
            : tr('focus.eyebrow')
        }
        title={tr('tab.focus')}
      >
        <Segmented
          style={styles.segment}
          value={timer.mode}
          onChange={(m) => setTimerMode(m)}
          options={MODES.map((m) => ({ value: m.mode, label: tr(m.label) }))}
        />
      </ScreenHeader>

      <View style={styles.center}>
        <ProgressRing size={292} stroke={16} progress={progress} color={color} gradient={color2} track={t.cardAlt}>
          <View style={{ transform: [{ scale }], marginBottom: 6 }}>
            <Icon3D name={isFocus ? plant(progress) : 'coffee'} color={isFocus ? color : '#F59E0B'} size={64} />
          </View>
          <Text style={[styles.time, { color: t.text }]}>
            {mm}:{ss}
          </Text>
          <Text style={[styles.state, { color: t.sub }]}>
            {timer.running
              ? isFocus
                ? tr('focus.state.growing')
                : tr('focus.state.rest')
              : timer.paused
                ? tr('focus.state.paused')
                : isFocus
                  ? tr('focus.state.plant')
                  : tr('focus.state.breakTime')}
          </Text>
        </ProgressRing>

        {!active ? (
          <Row style={{ marginTop: 18 }} gap={16}>
            <GlassButton text="−5" onPress={() => adjustTimer(-5)} label={tr('focus.minus5')} />
            <Text style={[styles.adjLabel, { color: t.text }]}>{tr('date.min', { n: Math.round(timer.durationSec / 60) })}</Text>
            <GlassButton text="+5" onPress={() => adjustTimer(5)} label={tr('focus.plus5')} />
          </Row>
        ) : null}

        <Row style={{ marginTop: 16 }} gap={6}>
          {Array.from({ length: cycleDots }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i < inCycle ? t.success : t.cardAlt }]} />
          ))}
          <Text style={[styles.cycle, { color: t.sub }]}>{tr('focus.cycle')}</Text>
        </Row>
      </View>

      <View style={styles.controls}>
        {!timer.running && !timer.paused ? (
          <Button title={isFocus ? tr('focus.startFocus') : tr('focus.startBreak')} icon="play" onPress={() => void startTimer()} style={{ flex: 1, backgroundColor: color, shadowColor: color }} />
        ) : null}
        {timer.running ? <Button title={tr('focus.pause')} icon="pause" variant="secondary" onPress={pauseTimer} style={{ flex: 1 }} /> : null}
        {timer.paused ? <Button title={tr('focus.resume')} icon="play" onPress={() => void startTimer()} style={{ flex: 1, backgroundColor: color, shadowColor: color }} /> : null}
        {active ? (
          isFocus ? (
            <Button title={tr('focus.giveUp')} icon="close" variant="danger" onPress={stopTimer} style={{ flex: 1 }} />
          ) : (
            <Button title={tr('focus.skip')} icon="play-skip-forward" variant="secondary" onPress={skipBreak} style={{ flex: 1 }} />
          )
        ) : !isFocus ? (
          <Button title={tr('focus.skip')} icon="play-skip-forward" variant="secondary" onPress={skipBreak} style={{ flex: 1 }} />
        ) : null}
      </View>

      <Card onPress={chooseTask} style={styles.taskCard}>
        <View style={[styles.taskIcon, { backgroundColor: t.primarySoft }]}>
          <Ionicons name={task ? 'checkmark-circle' : 'add'} size={22} color={t.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.taskLabel, { color: t.sub }]}>{tr('focus.chooseTitle')}</Text>
          <Text style={[styles.taskTitle, { color: t.text }]} numberOfLines={2}>
            {task ? task.title : tr('focus.pickTask')}
          </Text>
          {task ? (
            <Text style={[styles.taskLabel, { color: t.sub }]}>
              {task.estimate
                ? tr('focus.pomosOf', { done: task.pomodoros, est: task.estimate })
                : tr('focus.pomos', { count: task.pomodoros })}
            </Text>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={t.faint} />
      </Card>

      <SectionHeader title={tr('focus.garden')} count={todaySessions.length} />
      <Card>
        <Text style={[styles.gardenStat, { color: t.text }]}>
          {tr('focus.trees', { count: trees.length })} · {tr('focus.ofFocus', { time: formatMinutes(stat?.focusMin ?? 0) })}
        </Text>
        <View style={styles.garden}>
          {todaySessions.length === 0 ? (
            <Text style={[styles.gardenEmpty, { color: t.sub }]}>{tr('focus.gardenEmpty')}</Text>
          ) : (
            todaySessions.map((s) => <Icon3D key={s.id} name={s.tree} color={treeColor(s.tree, s.success)} size={38} muted={!s.success} />)
          )}
        </View>
        <Text style={[styles.gardenTotal, { color: t.faint }]}>
          {tr('focus.forestTotal', { trees: tr('focus.trees', { count: d.counters.sessionsDone }), time: formatMinutes(d.counters.focusMin) })}
        </Text>
      </Card>

      <Text style={[styles.hint, { color: t.faint }]}>
        {tr('focus.hint')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  segment: { alignSelf: 'flex-start', marginTop: 4 },
  center: { alignItems: 'center', marginTop: 8 },
  time: { fontFamily: font.display, fontSize: 52, lineHeight: 60, fontVariant: ['tabular-nums'], letterSpacing: -1.5, marginTop: 2 },
  state: { fontSize: 15, fontWeight: '600' },
  adjLabel: { fontFamily: font.displaySemi, fontSize: 16, minWidth: 72, textAlign: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  cycle: { fontSize: 13, marginLeft: 4, fontWeight: '500' },
  controls: { flexDirection: 'row', gap: 10, marginTop: 24 },
  taskCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16 },
  taskIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  taskLabel: { ...typeScale.caption, fontWeight: '500' },
  taskTitle: { fontSize: 16, fontWeight: '700', marginVertical: 2 },
  gardenStat: { fontFamily: font.displaySemi, fontSize: 16 },
  garden: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 14 },
  gardenEmpty: { fontSize: 14, lineHeight: 20 },
  gardenTotal: { fontSize: 13 },
  hint: { fontSize: 12.5, textAlign: 'center', marginTop: 18, lineHeight: 18, paddingHorizontal: 10 },
});
