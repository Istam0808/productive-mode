import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { memo, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { addDays, dayKey, formatDayLabel } from '@/lib/dates';
import { tr as trNow } from '@/lib/i18n';
import type { Task, TaskList } from '@/lib/types';
import { deleteTask, moveTask, setTimerTask, toggleTask, updateTask } from '@/store/actions';
import { useT } from '@/store/store';
import { elevation, priorityColor, radius, useTheme } from '@/theme';
import { showActions } from './Sheet';

export function Checkbox({ done, color, onPress, size = 24 }: { done: boolean; color: string; onPress: () => void; size?: number }) {
  const [scale] = useState(() => new Animated.Value(1));
  const press = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.75, duration: 80, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    onPress();
  };
  return (
    <Pressable onPress={press} hitSlop={12} accessibilityRole="checkbox" accessibilityState={{ checked: done }}>
      <Animated.View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: color,
          backgroundColor: done ? color : `${color}18`,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale }],
        }}
      >
        {done ? <Ionicons name="checkmark" size={size * 0.68} color="#fff" /> : null}
      </Animated.View>
    </Pressable>
  );
}

export function openTaskMenu(task: Task) {
  const today = dayKey();
  showActions({
    title: task.title,
    actions: [
      { label: trNow('menu.today'), icon: 'today-outline', onPress: () => moveTask(task.id, today) },
      { label: trNow('menu.tomorrow'), icon: 'sunny-outline', onPress: () => moveTask(task.id, addDays(today, 1)) },
      { label: trNow('menu.nextWeek'), icon: 'calendar-outline', onPress: () => moveTask(task.id, addDays(today, 7)) },
      {
        label: trNow('menu.focus'),
        icon: 'timer-outline',
        onPress: () => {
          setTimerTask(task.id);
          router.navigate('/focus');
        },
      },
      {
        label: trNow('priority.1'),
        icon: 'flag-outline',
        onPress: () => updateTask(task.id, { priority: 1 }),
      },
      { label: trNow('btn.delete'), icon: 'trash-outline', destructive: true, onPress: () => deleteTask(task.id) },
    ],
  });
}

function TaskRowInner({ task, list, showDate = true, compact }: { task: Task; list?: TaskList; showDate?: boolean; compact?: boolean }) {
  const t = useTheme();
  useT(); // перерисовка при смене языка (подписи дат)
  const today = dayKey();
  const overdue = !task.done && !!task.dueDate && task.dueDate < today;
  const pColor = priorityColor(t, task.priority);
  const subDone = task.subtasks.filter((s) => s.done).length;

  const meta: { key: string; node: ReactNode }[] = [];
  if (showDate && task.dueDate) {
    const c = overdue ? t.danger : task.dueDate === today ? t.success : t.sub;
    meta.push({
      key: 'date',
      node: (
        <View style={styles.meta}>
          <Ionicons name="calendar-clear-outline" size={12} color={c} />
          <Text style={[styles.metaText, { color: c }]}>{formatDayLabel(task.dueDate, today)}</Text>
        </View>
      ),
    });
  }
  if (task.dueTime) {
    meta.push({
      key: 'time',
      node: (
        <View style={styles.meta}>
          <Ionicons name={task.reminder !== null ? 'notifications-outline' : 'time-outline'} size={12} color={overdue ? t.danger : t.sub} />
          <Text style={[styles.metaText, { color: overdue ? t.danger : t.sub }]}>{task.dueTime}</Text>
        </View>
      ),
    });
  }
  if (task.repeat !== 'none') {
    meta.push({ key: 'repeat', node: <Ionicons name="repeat" size={13} color={t.sub} /> });
  }
  if (task.subtasks.length) {
    meta.push({
      key: 'sub',
      node: (
        <View style={styles.meta}>
          <Ionicons name="git-branch-outline" size={12} color={t.sub} />
          <Text style={[styles.metaText, { color: t.sub }]}>
            {subDone}/{task.subtasks.length}
          </Text>
        </View>
      ),
    });
  }
  if (task.estimate || task.pomodoros) {
    meta.push({
      key: 'pomo',
      node: (
        <View style={styles.meta}>
          <Ionicons name="timer-outline" size={12} color={t.sub} />
          <Text style={[styles.metaText, { color: t.sub }]}>
            {task.pomodoros}
            {task.estimate ? `/${task.estimate}` : ''}
          </Text>
        </View>
      ),
    });
  }
  if (list && list.id !== 'inbox') {
    meta.push({
      key: 'list',
      node: (
        <View style={styles.meta}>
          <MaterialCommunityIcons name={list.icon} size={13} color={list.color} />
          <Text style={[styles.metaText, { color: list.color }]} numberOfLines={1}>
            {list.name}
          </Text>
        </View>
      ),
    });
  }

  return (
    <Pressable
      onPress={() => router.push(`/task/${task.id}`)}
      onLongPress={() => openTaskMenu(task)}
      delayLongPress={300}
      style={({ pressed }) => [
        styles.row,
        compact && { paddingVertical: 11 },
        { backgroundColor: t.card, borderColor: t.dark ? t.border : 'transparent' },
        !task.done && elevation(t),
        task.done && { opacity: 0.85 },
        pressed && styles.pressed,
      ]}
    >
      <Checkbox done={task.done} color={task.done ? t.faint : pColor} onPress={() => toggleTask(task.id)} size={26} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text
          style={[styles.title, { color: task.done ? t.faint : t.text }, task.done && styles.done]}
          numberOfLines={compact ? 1 : 3}
        >
          {task.title}
        </Text>
        {meta.length && !task.done ? <View style={styles.metaRow}>{meta.map((m) => <View key={m.key}>{m.node}</View>)}</View> : null}
      </View>
      {task.priority !== 4 && !task.done ? <View style={[styles.prio, { backgroundColor: pColor }]} /> : null}
    </Pressable>
  );
}

export const TaskRow = memo(TaskRowInner);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: radius.lg - 4,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
  },
  pressed: { transform: [{ scale: 0.985 }] },
  prio: { width: 8, height: 8, borderRadius: 4 },
  title: { fontSize: 16, fontWeight: '600', lineHeight: 21, letterSpacing: -0.2 },
  done: { textDecorationLine: 'line-through' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  metaText: { fontSize: 13, fontWeight: '500' },
});
