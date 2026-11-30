import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { BarChart, Heatmap } from '@/components/Charts';
import { GlassButton, Segmented } from '@/components/glass';
import { Icon3D } from '@/components/Icon3D';
import { LevelCard } from '@/components/LevelCard';
import { Screen, ScreenHeader } from '@/components/Screen';
import { Card, SectionHeader } from '@/components/ui';
import { achievementDesc, achievementTitle, ACHIEVEMENTS } from '@/lib/achievements';
import { addDays, dayKey, parseDay, weekdayShort } from '@/lib/dates';
import type { Glyph } from '@/lib/icons';
import { bestStreak, levelInfo } from '@/lib/logic';
import { useData, useT } from '@/store/store';
import { elevation, font, radius, typeScale, useTheme } from '@/theme';

type Metric = 'tasks' | 'focusMin' | 'habits';

export default function ProgressScreen() {
  const t = useTheme();
  const tr = useT();
  const d = useData();
  const [metric, setMetric] = useState<Metric>('tasks');
  const today = dayKey();

  const week = Array.from({ length: 7 }, (_, i) => {
    const k = addDays(today, i - 6);
    return { label: weekdayShort(parseDay(k).getDay()), value: d.daily[k]?.[metric] ?? 0, highlight: k === today };
  });
  const weekTotal = week.reduce((s, x) => s + x.value, 0);
  const prevWeekTotal = Array.from({ length: 7 }, (_, i) => d.daily[addDays(today, i - 13)]?.[metric] ?? 0).reduce((a, b) => a + b, 0);
  const trend = prevWeekTotal ? Math.round(((weekTotal - prevWeekTotal) / prevWeekTotal) * 100) : null;
  const best = d.habits.reduce((m, h) => Math.max(m, bestStreak(h, today)), 0);
  const unlocked = ACHIEVEMENTS.filter((a) => d.achievements[a.id]).length;
  const metricColor = metric === 'tasks' ? t.primary : metric === 'focusMin' ? t.success : t.warning;
  const metricName = tr(metric === 'tasks' ? 'progress.unit.tasks' : metric === 'focusMin' ? 'progress.unit.focus' : 'progress.unit.habits');

  const tiles: { icon: Glyph; color: string; value: number; label: string }[] = [
    { icon: 'check-decagram', color: '#12A15A', value: d.counters.tasksDone, label: tr('progress.tile.tasks', { count: d.counters.tasksDone }) },
    { icon: 'timer-sand', color: '#3B82F6', value: Math.round((d.counters.focusMin / 60) * 10) / 10, label: tr('progress.tile.hours') },
    { icon: 'tree', color: '#16A34A', value: d.counters.sessionsDone, label: tr('progress.tile.trees', { count: d.counters.sessionsDone }) },
    { icon: 'fire', color: '#F97316', value: best, label: tr('progress.tile.best') },
  ];

  const level = levelInfo(d.xp);

  return (
    <Screen aurora="progress">
      <ScreenHeader
        eyebrow={`${tr('level.label', { n: level.level })} · ${d.xp} XP`}
        title={tr('screen.progress')}
        actions={
          <>
            <GlassButton icon="settings-outline" onPress={() => router.push('/settings')} label={tr('screen.settings')} />
            <GlassButton icon="close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} label={tr('btn.close')} />
          </>
        }
      />

      <LevelCard xp={d.xp} freezes={d.freezes} />

      <View style={styles.tiles}>
        {tiles.map((x) => (
          <Card key={x.icon} style={styles.tile}>
            <Icon3D name={x.icon} color={x.color} size={34} />
            <Text style={[styles.tileValue, { color: t.text }]} numberOfLines={1} adjustsFontSizeToFit>
              {x.value}
            </Text>
            <Text style={[styles.tileLabel, { color: t.sub }]}>{x.label}</Text>
          </Card>
        ))}
      </View>

      <SectionHeader title={tr('progress.last7')} />
      <Card style={{ gap: 16 }}>
        <Segmented
          style={styles.segment}
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'tasks', label: tr('tab.tasks') },
            { value: 'focusMin', label: tr('tab.focus') },
            { value: 'habits', label: tr('tab.habits') },
          ]}
        />
        <View style={{ gap: 4 }}>
          <Text style={[styles.weekTotal, { color: t.text }]}>
            {weekTotal} <Text style={[styles.weekUnit, { color: t.sub }]}>{metricName}</Text>
          </Text>
          {trend !== null ? (
            <Text style={[styles.trend, { color: trend >= 0 ? t.success : t.danger }]}>
              {trend >= 0 ? '▲' : '▼'} {tr('progress.trend', { n: Math.abs(trend) })}
            </Text>
          ) : null}
        </View>
        <BarChart data={week} color={metricColor} />
      </Card>

      <SectionHeader title={tr('progress.activity')} />
      <Card>
        <Heatmap
          today={today}
          color={t.success}
          value={(k) => {
            const s = d.daily[k];
            return s ? s.tasks + s.sessions * 2 + s.habits : 0;
          }}
        />
        <Text style={[styles.hmHint, { color: t.sub }]}>{tr('progress.hmHint')}</Text>
      </Card>

      <SectionHeader title={tr('progress.achievements')} count={unlocked} />
      <View style={styles.achievements}>
        {ACHIEVEMENTS.map((a) => {
          const got = !!d.achievements[a.id];
          const title = achievementTitle(a);
          const status = got ? tr('progress.got') : tr('progress.notGot');
          return (
            <Pressable
              key={a.id}
              onPress={() => Alert.alert(title, `${achievementDesc(a)}\n\n${status}`)}
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${status}`}
              style={({ pressed }) => [
                styles.achievement,
                { backgroundColor: got ? t.card : t.cardAlt, borderColor: got ? t.primary : 'transparent' },
                got && elevation(t),
                pressed && { transform: [{ scale: 0.95 }] },
              ]}
            >
              <Icon3D name={a.icon} color={a.color} size={46} muted={!got} />
              <Text style={[styles.achTitle, { color: got ? t.text : t.sub }]} numberOfLines={2}>
                {title}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.hmHint, { color: t.sub, textAlign: 'center', marginTop: 14 }]}>
        {tr('progress.unlocked', { n: unlocked, total: ACHIEVEMENTS.length })}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  segment: { alignSelf: 'flex-start' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginTop: 12 },
  tile: { width: '48%', gap: 4, paddingVertical: 16 },
  tileValue: { fontFamily: font.display, fontSize: 28, lineHeight: 34, letterSpacing: -1, marginTop: 4 },
  tileLabel: { ...typeScale.caption, fontWeight: '500' },
  weekTotal: { fontFamily: font.display, fontSize: 30, lineHeight: 36, letterSpacing: -1 },
  weekUnit: { fontFamily: undefined, fontSize: 15, fontWeight: '600', letterSpacing: 0 },
  trend: { fontSize: 13, fontWeight: '700' },
  hmHint: { fontSize: 13, marginTop: 10 },
  achievements: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  achievement: { width: '23%', aspectRatio: 0.86, borderRadius: radius.md + 2, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', padding: 6, gap: 6 },
  achTitle: { fontSize: 11, fontWeight: '700', textAlign: 'center', lineHeight: 13 },
});
