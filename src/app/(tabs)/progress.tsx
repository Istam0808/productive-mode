import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarChart, Heatmap } from '@/components/Charts';
import { LevelCard } from '@/components/LevelCard';
import { Card, Chip, IconButton, Row, SectionHeader } from '@/components/ui';
import { ACHIEVEMENTS } from '@/lib/achievements';
import { addDays, dayKey, parseDay, plural, WEEKDAYS_SHORT } from '@/lib/dates';
import { bestStreak } from '@/lib/logic';
import { useData } from '@/store/store';
import { useTheme } from '@/theme';

type Metric = 'tasks' | 'focusMin' | 'habits';

export default function ProgressScreen() {
  const t = useTheme();
  const d = useData();
  const insets = useSafeAreaInsets();
  const [metric, setMetric] = useState<Metric>('tasks');
  const today = dayKey();

  const week = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const k = addDays(today, i - 6);
        return { label: WEEKDAYS_SHORT[parseDay(k).getDay()], value: d.daily[k]?.[metric] ?? 0, highlight: k === today };
      }),
    [d.daily, metric, today],
  );
  const weekTotal = week.reduce((s, x) => s + x.value, 0);
  const prevWeekTotal = Array.from({ length: 7 }, (_, i) => d.daily[addDays(today, i - 13)]?.[metric] ?? 0).reduce((a, b) => a + b, 0);
  const trend = prevWeekTotal ? Math.round(((weekTotal - prevWeekTotal) / prevWeekTotal) * 100) : null;
  const best = d.habits.reduce((m, h) => Math.max(m, bestStreak(h, today)), 0);
  const unlocked = ACHIEVEMENTS.filter((a) => d.achievements[a.id]).length;
  const metricColor = metric === 'tasks' ? t.primary : metric === 'focusMin' ? t.success : t.warning;
  const metricName = metric === 'tasks' ? 'задач' : metric === 'focusMin' ? 'мин фокуса' : 'отметок привычек';

  const tiles = [
    { emoji: '✅', value: d.counters.tasksDone, label: plural(d.counters.tasksDone, 'задача', 'задачи', 'задач') },
    { emoji: '⏱', value: Math.round((d.counters.focusMin / 60) * 10) / 10, label: 'часов фокуса' },
    { emoji: '🌳', value: d.counters.sessionsDone, label: plural(d.counters.sessionsDone, 'дерево', 'дерева', 'деревьев') },
    { emoji: '🔥', value: best, label: 'лучшая серия' },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 40 }}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: t.text }]}>Прогресс</Text>
        <IconButton icon="settings-outline" onPress={() => router.push('/settings')} color={t.sub} label="Настройки" />
      </View>

      <LevelCard xp={d.xp} freezes={d.freezes} />

      <View style={styles.tiles}>
        {tiles.map((x) => (
          <Card key={x.label} style={styles.tile}>
            <Text style={{ fontSize: 22 }}>{x.emoji}</Text>
            <Text style={[styles.tileValue, { color: t.text }]}>{x.value}</Text>
            <Text style={[styles.tileLabel, { color: t.sub }]}>{x.label}</Text>
          </Card>
        ))}
      </View>

      <SectionHeader title="Последние 7 дней" />
      <Card style={{ gap: 14 }}>
        <Row style={{ flexWrap: 'wrap' }}>
          <Chip small label="Задачи" selected={metric === 'tasks'} onPress={() => setMetric('tasks')} />
          <Chip small label="Фокус" color={t.success} selected={metric === 'focusMin'} onPress={() => setMetric('focusMin')} />
          <Chip small label="Привычки" color={t.warning} selected={metric === 'habits'} onPress={() => setMetric('habits')} />
        </Row>
        <Text style={[styles.weekTotal, { color: t.text }]}>
          {weekTotal} {metricName}
          {trend !== null ? (
            <Text style={{ color: trend >= 0 ? t.success : t.danger, fontSize: 14 }}>
              {'  '}
              {trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}% к прошлой неделе
            </Text>
          ) : null}
        </Text>
        <BarChart data={week} color={metricColor} />
      </Card>

      <SectionHeader title="Активность" />
      <Card>
        <Heatmap
          today={today}
          color={t.success}
          value={(k) => {
            const s = d.daily[k];
            return s ? s.tasks + s.sessions * 2 + s.habits : 0;
          }}
        />
        <Text style={[styles.hmHint, { color: t.faint }]}>Задачи, фокус-сессии и привычки за 4 месяца</Text>
      </Card>

      <SectionHeader title={`Достижения · ${unlocked}/${ACHIEVEMENTS.length}`} />
      <View style={styles.achievements}>
        {ACHIEVEMENTS.map((a) => {
          const got = !!d.achievements[a.id];
          return (
            <Pressable
              key={a.id}
              onPress={() => Alert.alert(`${a.emoji} ${a.title}`, `${a.desc}${got ? '\n\n✅ Получено' : '\n\n🔒 Ещё не получено'}`)}
              style={[styles.achievement, { backgroundColor: t.card, borderColor: got ? t.primary : t.border }]}
            >
              <Text style={[styles.achEmoji, !got && { opacity: 0.25 }]}>{a.emoji}</Text>
              <Text style={[styles.achTitle, { color: got ? t.text : t.faint }]} numberOfLines={2}>
                {a.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginTop: 12 },
  tile: { width: '48%', gap: 2, paddingVertical: 14 },
  tileValue: { fontSize: 26, fontWeight: '800', marginTop: 4 },
  tileLabel: { fontSize: 13, fontWeight: '500' },
  weekTotal: { fontSize: 18, fontWeight: '800' },
  hmHint: { fontSize: 12, marginTop: 10 },
  achievements: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  achievement: { width: '23%', aspectRatio: 0.9, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', padding: 6, gap: 4 },
  achEmoji: { fontSize: 28 },
  achTitle: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
});
