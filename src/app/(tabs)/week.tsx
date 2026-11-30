import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Aurora } from '@/components/Aurora';
import { Glass, GlassButton, Segmented } from '@/components/glass';
import { Checkbox, openTaskMenu } from '@/components/TaskRow';
import { addDays, capitalize, dayKey, makeTime, parseDay, weekdayName, weekdayShort } from '@/lib/dates';
import { buildSchedule, daysFrom, HOURS, rangeLabel, slotKey, startOfWeek, type ScheduleItem } from '@/lib/schedule';
import type { DayKey, Priority } from '@/lib/types';
import { toggleTask } from '@/store/actions';
import { useNow } from '@/store/engine';
import { useData, useT } from '@/store/store';
import { font, priorityColor, radius, typeScale, useTheme, type Theme } from '@/theme';

type Span = 7 | 3 | 1;

const SPANS: Span[] = [7, 3, 1];

/** Сколько задач без времени показывать в клетке «Весь день», остальное — «+N». */
const ALL_DAY_MAX: Record<Span, number> = { 7: 2, 3: 3, 1: 6 };

const HOUR_COL = 44;

/** Размер текста в клетке зависит от ширины столбца. */
const SIZES: Record<Span, { title: number; line: number; lines: number; time: number }> = {
  7: { title: 10.5, line: 13, lines: 4, time: 9.5 },
  3: { title: 12.5, line: 16, lines: 3, time: 11 },
  1: { title: 15, line: 20, lines: 2, time: 13 },
};



function softColor(t: Theme, p: Priority): string {
  return p === 1 ? t.dangerSoft : p === 2 ? t.warningSoft : p === 3 ? t.infoSoft : t.cardAlt;
}

export default function WeekScreen() {
  const t = useTheme();
  const tr = useT();
  const { tasks, habits, lists } = useData();
  const insets = useSafeAreaInsets();
  const nowMs = useNow(true, 30_000);
  const today = dayKey(new Date(nowMs));
  const nowHour = new Date(nowMs).getHours();
  const nowMinute = new Date(nowMs).getMinutes();

  const [span, setSpan] = useState<Span>(7);
  const [start, setStart] = useState<DayKey>(() => startOfWeek(today));
  const days = useMemo(() => daysFrom(start, span), [start, span]);
  const schedule = useMemo(() => buildSchedule(tasks, habits, days, today), [tasks, habits, days, today]);
  const hasToday = days.includes(today);
  const isEmpty = schedule.total.total === 0 && Object.keys(schedule.slots).length === 0;

  /* ── прокрутка к текущему часу ── */
  const scrollRef = useRef<ScrollViewInstance>(null);
  const rowY = useRef<Record<number, number>>({});
  const pendingHour = useRef<number | null>(nowHour > 1 ? nowHour - 1 : null);
  const onRowLayout = (h: number) => (e: LayoutChangeEvent) => {
    rowY.current[h] = e.nativeEvent.layout.y;
    if (pendingHour.current === h) {
      pendingHour.current = null;
      scrollRef.current?.scrollTo({ y: e.nativeEvent.layout.y, animated: false });
    }
  };
  const scrollToHour = (h: number) => {
    const y = rowY.current[h];
    if (y === undefined) pendingHour.current = h;
    else scrollRef.current?.scrollTo({ y, animated: true });
  };

  /* ── навигация ── */
  const changeSpan = (next: Span) => {
    if (next === span) return;
    const focus = hasToday ? today : days[0];
    setStart(next === 7 ? startOfWeek(focus) : focus);
    setSpan(next);
  };
  const shift = (dir: 1 | -1) => setStart((s) => addDays(s, dir * span));
  const goToday = () => {
    setStart(span === 7 ? startOfWeek(today) : today);
    scrollToHour(Math.max(0, nowHour - 1));
  };
  const openDay = (day: DayKey) => {
    if (span === 1) {
      setSpan(7);
      setStart(startOfWeek(day));
    } else {
      setSpan(1);
      setStart(day);
    }
  };
  const addAt = (day: DayKey, hour: number | null) =>
    router.push({ pathname: '/task/[id]', params: { id: 'new', due: day, ...(hour === null ? {} : { time: makeTime(hour, 0) }) } });

  const subtitle = span === 1 ? `${capitalize(weekdayName(parseDay(start).getDay()))}, ${rangeLabel(days)}` : rangeLabel(days);
  const spanOptions = SPANS.map((value) => ({ value, label: tr(`week.span.${value}`) }));
  const doneSuffix = (done: boolean) => (done ? tr('week.a11y.done') : '');
  const todayTint = t.dark ? '#191733' : '#F6F5FF';
  const sz = SIZES[span];

  const renderItem = (item: ScheduleItem) => {
    if (item.kind === 'habit') {
      const h = item.habit;
      return (
        <Pressable
          key={item.key}
          onPress={() => router.push(`/habit/${h.id}`)}
          accessibilityLabel={`${tr('screen.habit')} ${h.name}, ${item.time}${doneSuffix(item.done)}`}
          style={[styles.block, styles.habit, { backgroundColor: `${h.color}2B`, opacity: item.done ? 0.55 : 1 }]}
        >
          {span !== 7 || item.time.slice(3) !== '00' ? <Text style={[styles.time, { fontSize: sz.time, color: t.sub }]}>{item.time}</Text> : null}
          <Text numberOfLines={sz.lines} style={[styles.title, { fontSize: sz.title, lineHeight: sz.line, color: t.text }, item.done && styles.strike]}>
            {item.done ? '✓ ' : ''}
            <MaterialCommunityIcons name={h.icon} size={sz.title + 1} color={h.color} /> {h.name}
          </Text>
        </Pressable>
      );
    }
    const task = item.task;
    const c = priorityColor(t, task.priority);
    const overdue = !task.done && !item.projected && item.day < today;
    const showTime = item.time && (span !== 7 || item.time.slice(3) !== '00');
    const list = span === 1 ? lists.find((l) => l.id === task.listId) : undefined;
    return (
      <Pressable
        key={item.key}
        onPress={() => router.push(`/task/${task.id}`)}
        onLongPress={() => openTaskMenu(task)}
        accessibilityLabel={`${tr('screen.task')} ${task.title}${item.time ? `, ${item.time}` : ''}${doneSuffix(task.done)}`}
        style={[
          styles.block,
          { backgroundColor: softColor(t, task.priority), borderLeftColor: overdue ? t.danger : c, opacity: task.done ? 0.5 : 1 },
          span === 1 && styles.blockWide,
        ]}
      >
        {span === 1 && !item.projected ? <Checkbox done={task.done} color={c} size={22} onPress={() => toggleTask(task.id)} /> : null}
        <View style={{ flex: span === 1 ? 1 : undefined }}>
          {showTime ? <Text style={[styles.time, { fontSize: sz.time, color: overdue ? t.danger : t.sub }]}>{item.time}</Text> : null}
          <Text
            numberOfLines={sz.lines}
            style={[styles.title, { fontSize: sz.title, lineHeight: sz.line, color: overdue ? t.danger : t.text }, task.done && styles.strike]}
          >
            {task.repeat !== 'none' ? '↻ ' : ''}
            {task.title}
          </Text>
          {list ? (
            <Text style={[styles.time, { fontSize: 12, color: t.sub, marginTop: 2 }]}>
              <MaterialCommunityIcons name={list.icon} size={12} color={list.color} /> {list.name}
              {task.subtasks.length
                ? `  ·  ${tr('count.subtasks', { done: task.subtasks.filter((s) => s.done).length, count: task.subtasks.length })}`
                : ''}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  };

  const renderCell = (day: DayKey, hour: number | null, all: ScheduleItem[]) => {
    const limit = hour === null ? ALL_DAY_MAX[span] : all.length;
    const items = all.length > limit ? all.slice(0, limit - 1) : all;
    const hidden = all.length - items.length;
    const past = day < today || (day === today && hour !== null && hour < nowHour);
    const isNow = day === today && hour === nowHour;
    const base = past ? t.bg : day === today ? todayTint : t.card;
    const when = `${capitalize(weekdayName(parseDay(day).getDay()))}, ${hour === null ? tr('week.noTime') : makeTime(hour, 0)}`;
    return (
      <Pressable
        key={day}
        onPress={() => addAt(day, hour)}
        accessibilityLabel={tr('week.a11y.add', { when })}
        style={({ pressed }) => [styles.cell, { borderLeftColor: t.border, backgroundColor: pressed ? `${t.primary}2E` : base }]}
      >
        {({ pressed }) => (
          <>
            {items.map(renderItem)}
            {hidden ? (
              <Pressable onPress={() => openDay(day)} hitSlop={4} accessibilityLabel={tr('week.a11y.more', { n: hidden })}>
                <Text style={[styles.more, { color: t.primary, backgroundColor: t.primarySoft }]}>+{hidden}</Text>
              </Pressable>
            ) : null}
            {pressed && all.length === 0 ? <Ionicons name="add" size={18} color={t.primary} style={styles.plus} /> : null}
            {isNow ? (
              <View style={[styles.nowLine, { top: `${(nowMinute / 60) * 100}%`, backgroundColor: t.danger }]}>
                <View style={[styles.nowDot, { backgroundColor: t.danger }]} />
              </View>
            ) : null}
          </>
        )}
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 2 }}>
      <Aurora name="week" height={320} />
      {/* ── шапка ── */}
      <View style={styles.top}>
        <View style={styles.topRow}>
          <Text style={[typeScale.eyebrow, styles.eyebrow, { color: t.sub }]} numberOfLines={1}>
            {subtitle}
          </Text>
          <GlassButton icon="information" onPress={() => Alert.alert(tr('week.help.title'), tr('week.help'))} label={tr('week.help.title')} />
          <GlassButton icon="add" tint={t.primary} onPress={() => addAt(hasToday ? today : days[0], null)} label={tr('btn.newTask')} />
        </View>
        <View style={styles.titleRow}>
          <Text style={[typeScale.largeTitle, { color: t.text, flexShrink: 1 }]} numberOfLines={1} adjustsFontSizeToFit>
            {tr('tab.week')}
          </Text>
          <Glass style={styles.nav}>
            <Pressable onPress={() => shift(-1)} hitSlop={4} style={styles.navArrow} accessibilityRole="button" accessibilityLabel={tr('btn.back')}>
              <Ionicons name="chevron-back" size={20} color={t.text} />
            </Pressable>
            <Pressable
              onPress={goToday}
              accessibilityRole="button"
              style={[styles.todayBtn, !hasToday && { backgroundColor: t.primary }]}
            >
              <Text style={[styles.todayText, { color: hasToday ? t.text : '#fff' }]}>{tr('date.today')}</Text>
            </Pressable>
            <Pressable onPress={() => shift(1)} hitSlop={4} style={styles.navArrow} accessibilityRole="button" accessibilityLabel={tr('btn.forward')}>
              <Ionicons name="chevron-forward" size={20} color={t.text} />
            </Pressable>
          </Glass>
        </View>
        <Segmented stretch value={span} onChange={changeSpan} options={spanOptions} />
        {isEmpty ? (
          <Text style={[styles.empty, { color: t.sub }]}>
            {hasToday ? tr('week.empty.week') : tr('week.empty.period')} {tr('week.empty.hint')}
          </Text>
        ) : null}
      </View>

      {/* ── дни (закреплены) ── */}
      <View style={[styles.grid, { borderColor: t.border, backgroundColor: t.card }]}>
        <View style={[styles.row, { borderTopWidth: 0 }]}>
          <View style={[styles.hourCol, { justifyContent: 'center' }]}>
            <Ionicons name="time-outline" size={16} color={t.faint} />
          </View>
          {days.map((day) => {
            const dt = parseDay(day);
            const wd = dt.getDay();
            const isToday = day === today;
            const weekend = wd === 0 || wd === 6;
            const c = schedule.counts[day];
            const allDone = c.total > 0 && c.done === c.total;
            return (
              <Pressable
                key={day}
                onPress={() => openDay(day)}
                accessibilityLabel={tr('week.a11y.day', { day: capitalize(weekdayName(wd)), date: dt.getDate(), total: c.total, done: c.done })}
                style={({ pressed }) => [styles.dayHead, { borderLeftColor: t.border, opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.dayName, { color: isToday ? t.primary : weekend ? t.danger : t.sub }]} numberOfLines={1}>
                  {span === 1 ? capitalize(weekdayName(wd)) : weekdayShort(wd)}
                </Text>
                <View style={[styles.dayNum, isToday && { backgroundColor: t.primary }]}>
                  <Text style={[styles.dayNumText, { color: isToday ? '#fff' : t.text }]}>{dt.getDate()}</Text>
                </View>
                <Text style={[styles.dayCount, { color: allDone ? t.success : c.total ? t.sub : t.faint }]}>
                  {c.total ? `${allDone ? '✓ ' : ''}${c.done}/${c.total}` : '—'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* ── задачи без времени (тоже закреплены) ── */}
        <View style={[styles.row, { borderTopColor: t.border }]}>
          <View style={styles.hourCol}>
            <Text style={[styles.allDay, { color: t.sub }]}>{tr('week.allDay')}</Text>
          </View>
          {days.map((day) => renderCell(day, null, schedule.allDay[day]))}
        </View>
      </View>

      {/* ── часы ── */}
      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={[styles.grid, styles.gridBody, { borderColor: t.border, backgroundColor: t.card }]}>
          {HOURS.map((h) => {
            const nowRow = hasToday && h === nowHour;
            return (
              <View key={h} onLayout={onRowLayout(h)} style={[styles.row, styles.hourRow, { borderTopColor: nowRow ? t.danger : t.border }]}>
                <View style={styles.hourCol}>
                  <Text style={[styles.hourText, { color: nowRow ? t.danger : t.sub }, nowRow && { fontWeight: '800' }]}>{makeTime(h, 0)}</Text>
                </View>
                {days.map((day) => renderCell(day, h, schedule.slots[slotKey(day, h)] ?? []))}
              </View>
            );
          })}
        </View>

        <View style={styles.legend}>
          {([1, 2, 3, 4] as Priority[]).map((p) => (
            <View key={p} style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: priorityColor(t, p) }]} />
              <Text style={[styles.legendText, { color: t.sub }]}>{p === 4 ? tr('priority.other') : tr(`priority.${p}`)}</Text>
            </View>
          ))}
          <Text style={[styles.legendText, { color: t.sub }]}>↻ {tr('week.legend.repeat')}</Text>
          <View style={styles.legendItem}>
            <MaterialCommunityIcons name="water" size={13} color="#3B82F6" />
            <Text style={[styles.legendText, { color: t.sub }]}>{tr('week.legend.habit')}</Text>
          </View>
        </View>
        <Text style={[styles.footer, { color: t.faint }]}>
          {tr('week.footer')}
        </Text>
      </ScrollView>
    </View>
  );
}

const hair = StyleSheet.hairlineWidth;

const styles = StyleSheet.create({
  top: { paddingHorizontal: 20, paddingBottom: 12, gap: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 },
  eyebrow: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  nav: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, padding: 3, height: 44 },
  navArrow: { width: 36, height: 38, alignItems: 'center', justifyContent: 'center' },
  todayBtn: { paddingHorizontal: 12, height: 34, borderRadius: radius.pill, justifyContent: 'center' },
  todayText: { fontSize: 14, fontWeight: '700' },
  empty: { fontSize: 13, lineHeight: 18 },

  grid: { marginHorizontal: 8, borderWidth: hair, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, overflow: 'hidden' },
  gridBody: { borderTopWidth: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  row: { flexDirection: 'row', borderTopWidth: hair },
  hourRow: { minHeight: 50 },
  hourCol: { width: HOUR_COL, alignItems: 'center', paddingTop: 5 },
  hourText: { fontSize: 11.5, fontWeight: '600', fontVariant: ['tabular-nums'] },
  allDay: { fontSize: 10.5, fontWeight: '700', textAlign: 'center', lineHeight: 13 },

  dayHead: { flex: 1, alignItems: 'center', paddingVertical: 8, gap: 3, borderLeftWidth: hair },
  dayName: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.3 },
  dayNum: { minWidth: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  dayNumText: { fontFamily: font.displaySemi, fontSize: 14, fontVariant: ['tabular-nums'] },
  dayCount: { fontSize: 10.5, fontWeight: '700', fontVariant: ['tabular-nums'] },

  cell: { flex: 1, minHeight: 34, padding: 2, gap: 2, borderLeftWidth: hair },
  plus: { alignSelf: 'center', marginTop: 6 },
  nowLine: { position: 'absolute', left: 0, right: 0, height: 2, marginTop: -1, pointerEvents: 'none' },
  nowDot: { position: 'absolute', left: -1, top: -3, width: 8, height: 8, borderRadius: 4 },

  more: { fontSize: 11, fontWeight: '800', textAlign: 'center', borderRadius: 6, paddingVertical: 2, overflow: 'hidden' },
  block: { borderRadius: 7, borderLeftWidth: 3, paddingHorizontal: 3, paddingVertical: 3 },
  blockWide: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12 },
  habit: { borderLeftWidth: 0, borderRadius: 10, paddingHorizontal: 5 },
  time: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  title: { fontWeight: '600', letterSpacing: -0.1 },
  strike: { textDecorationLine: 'line-through' },

  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingHorizontal: 16, marginTop: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendBar: { width: 4, height: 12, borderRadius: 2 },
  legendText: { fontSize: 12, fontWeight: '600' },
  footer: { fontSize: 12, lineHeight: 17, textAlign: 'center', paddingHorizontal: 24, marginTop: 10 },
});
