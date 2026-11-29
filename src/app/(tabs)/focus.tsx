import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProgressRing } from '@/components/ProgressRing';
import { showActions } from '@/components/Sheet';
import { Button, Card, Chip, Row, SectionHeader, type IconName } from '@/components/ui';
import { dayKey, formatMinutes, plural } from '@/lib/dates';
import { sortTasks } from '@/lib/logic';
import type { TimerMode } from '@/lib/types';
import { adjustTimer, pauseTimer, setTimerMode, setTimerTask, skipBreak, startTimer, stopTimer } from '@/store/actions';
import { useNow } from '@/store/engine';
import { useData } from '@/store/store';
import { useTheme } from '@/theme';

const MODES: { mode: TimerMode; label: string }[] = [
  { mode: 'focus', label: 'Фокус' },
  { mode: 'short', label: 'Перерыв' },
  { mode: 'long', label: 'Длинный перерыв' },
];

function plant(progress: number, running: boolean): string {
  if (!running && progress === 0) return '🌱';
  if (progress < 0.25) return '🌱';
  if (progress < 0.5) return '🌿';
  if (progress < 0.8) return '🪴';
  return '🌳';
}

export default function FocusScreen() {
  const t = useTheme();
  const d = useData();
  const insets = useSafeAreaInsets();
  const timer = d.timer;
  const now = useNow(timer.running, 500);
  const active = timer.running || timer.paused;

  const remaining = timer.running ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : timer.paused ? timer.remainingSec : timer.durationSec;
  const progress = active ? 1 - remaining / timer.durationSec : 0;
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const isFocus = timer.mode === 'focus';
  const color = isFocus ? t.success : t.info;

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
      title: 'Над чем работаешь?',
      actions: [
        ...candidates.map((x) => ({
          label: `${x.title}${x.pomodoros ? `  🍅${x.pomodoros}` : ''}`,
          icon: (x.id === timer.taskId ? 'radio-button-on' : 'radio-button-off') as IconName,
          onPress: () => setTimerTask(x.id),
        })),
        { label: 'Без задачи', icon: 'remove-circle-outline', onPress: () => setTimerTask(null) },
      ],
    });
  };

  const scale = isFocus ? 0.75 + progress * 0.55 : 1;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 40 }}>
      <Text style={[styles.title, { color: t.text }]}>Фокус</Text>

      <Row style={{ marginTop: 12, flexWrap: 'wrap' }}>
        {MODES.map((m) => (
          <Chip
            key={m.mode}
            label={m.label}
            selected={timer.mode === m.mode}
            color={m.mode === 'focus' ? t.success : t.info}
            onPress={() => setTimerMode(m.mode)}
          />
        ))}
      </Row>

      <View style={styles.center}>
        <ProgressRing size={290} stroke={14} progress={progress} color={color} track={t.cardAlt}>
          <Text style={{ fontSize: 64, transform: [{ scale }] }}>{isFocus ? plant(progress, timer.running) : '☕️'}</Text>
          <Text style={[styles.time, { color: t.text }]}>
            {mm}:{ss}
          </Text>
          <Text style={[styles.state, { color: t.sub }]}>
            {timer.running ? (isFocus ? 'Дерево растёт…' : 'Отдыхай') : timer.paused ? 'Пауза' : isFocus ? 'Посади дерево' : 'Время отдохнуть'}
          </Text>
        </ProgressRing>

        {!active ? (
          <Row style={{ marginTop: 14 }} gap={18}>
            <Pressable onPress={() => adjustTimer(-5)} style={[styles.adj, { backgroundColor: t.cardAlt }]} accessibilityLabel="Минус 5 минут">
              <Text style={[styles.adjText, { color: t.text }]}>−5</Text>
            </Pressable>
            <Text style={[styles.adjLabel, { color: t.sub }]}>{Math.round(timer.durationSec / 60)} мин</Text>
            <Pressable onPress={() => adjustTimer(5)} style={[styles.adj, { backgroundColor: t.cardAlt }]} accessibilityLabel="Плюс 5 минут">
              <Text style={[styles.adjText, { color: t.text }]}>+5</Text>
            </Pressable>
          </Row>
        ) : null}

        <Row style={{ marginTop: 10 }} gap={6}>
          {Array.from({ length: cycleDots }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i < inCycle ? t.success : t.cardAlt }]} />
          ))}
          <Text style={[styles.cycle, { color: t.faint }]}>до длинного перерыва</Text>
        </Row>
      </View>

      <View style={styles.controls}>
        {!timer.running && !timer.paused ? (
          <Button title={isFocus ? 'Начать фокус' : 'Начать перерыв'} icon="play" onPress={() => void startTimer()} style={{ flex: 1, backgroundColor: color }} />
        ) : null}
        {timer.running ? <Button title="Пауза" icon="pause" variant="secondary" onPress={pauseTimer} style={{ flex: 1 }} /> : null}
        {timer.paused ? <Button title="Продолжить" icon="play" onPress={() => void startTimer()} style={{ flex: 1, backgroundColor: color }} /> : null}
        {active ? (
          isFocus ? (
            <Button title="Сдаться" icon="close" variant="danger" onPress={stopTimer} style={{ flex: 1 }} />
          ) : (
            <Button title="Пропустить" icon="play-skip-forward" variant="secondary" onPress={skipBreak} style={{ flex: 1 }} />
          )
        ) : !isFocus ? (
          <Button title="Пропустить" icon="play-skip-forward" variant="secondary" onPress={skipBreak} style={{ flex: 1 }} />
        ) : null}
      </View>

      <Card onPress={chooseTask} style={styles.taskCard}>
        <Ionicons name={task ? 'checkmark-circle-outline' : 'add-circle-outline'} size={24} color={t.primary} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.taskLabel, { color: t.sub }]}>Над чем работаешь?</Text>
          <Text style={[styles.taskTitle, { color: t.text }]} numberOfLines={2}>
            {task ? task.title : 'Выбрать задачу'}
          </Text>
          {task ? (
            <Text style={[styles.taskLabel, { color: t.sub }]}>
              🍅 {task.pomodoros}
              {task.estimate ? ` из ${task.estimate}` : ''} помидоров
            </Text>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={t.faint} />
      </Card>

      <SectionHeader title="Сад сегодня" />
      <Card>
        <Text style={[styles.gardenStat, { color: t.text }]}>
          {trees.length} {plural(trees.length, 'дерево', 'дерева', 'деревьев')} · {formatMinutes(stat?.focusMin ?? 0)} фокуса
        </Text>
        <View style={styles.garden}>
          {todaySessions.length === 0 ? (
            <Text style={[styles.gardenEmpty, { color: t.sub }]}>Заверши фокус-сессию — здесь вырастет дерево. Сдашься — растение завянет 🥀</Text>
          ) : (
            todaySessions.map((s) => (
              <Text key={s.id} style={{ fontSize: 30 }}>
                {s.tree}
              </Text>
            ))
          )}
        </View>
        <Text style={[styles.gardenTotal, { color: t.faint }]}>
          Всего в лесу: {d.counters.sessionsDone} 🌳 · {formatMinutes(d.counters.focusMin)}
        </Text>
      </Card>

      <Text style={[styles.hint, { color: t.faint }]}>
        Таймер идёт даже в фоне — когда время выйдет, придёт уведомление. Длительности меняются в настройках.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  center: { alignItems: 'center', marginTop: 22 },
  time: { fontSize: 54, fontWeight: '200', fontVariant: ['tabular-nums'], letterSpacing: 1, marginTop: 4 },
  state: { fontSize: 15, fontWeight: '600' },
  adj: { width: 52, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  adjText: { fontSize: 16, fontWeight: '700' },
  adjLabel: { fontSize: 15, fontWeight: '600', minWidth: 60, textAlign: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  cycle: { fontSize: 12, marginLeft: 4 },
  controls: { flexDirection: 'row', gap: 10, marginTop: 22 },
  taskCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
  taskLabel: { fontSize: 13, fontWeight: '500' },
  taskTitle: { fontSize: 16, fontWeight: '700', marginVertical: 2 },
  gardenStat: { fontSize: 15, fontWeight: '700' },
  garden: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 },
  gardenEmpty: { fontSize: 14, lineHeight: 19 },
  gardenTotal: { fontSize: 12.5 },
  hint: { fontSize: 12, textAlign: 'center', marginTop: 18, lineHeight: 17 },
});
