import { StyleSheet, Text, View } from 'react-native';
import { levelInfo } from '@/lib/logic';
import { useTheme } from '@/theme';
import { Card, ProgressBar } from './ui';

export function LevelCard({ xp, freezes }: { xp: number; freezes: number }) {
  const t = useTheme();
  const info = levelInfo(xp);
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={[styles.badge, { backgroundColor: t.primary }]}>
        <Text style={styles.badgeSmall}>ур.</Text>
        <Text style={styles.badgeNum}>{info.level}</Text>
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={styles.row}>
          <Text style={[styles.title, { color: t.text }]}>{info.title}</Text>
          <Text style={[styles.xp, { color: t.sub }]}>
            {info.current}/{info.needed} XP
          </Text>
        </View>
        <ProgressBar progress={info.progress} />
        <Text style={[styles.hint, { color: t.sub }]}>
          🧊 Заморозок серии: {freezes} · всего {xp} XP
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  badge: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  badgeSmall: { color: '#fff', fontSize: 10, fontWeight: '700', opacity: 0.85, marginBottom: -3 },
  badgeNum: { color: '#fff', fontSize: 22, fontWeight: '800' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  title: { fontSize: 16, fontWeight: '700' },
  xp: { fontSize: 13, fontWeight: '600' },
  hint: { fontSize: 12.5 },
});
