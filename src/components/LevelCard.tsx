import { StyleSheet, Text, View } from 'react-native';
import { levelInfo } from '@/lib/logic';
import { useT } from '@/store/store';
import { font, useTheme } from '@/theme';
import { Icon3D } from './Icon3D';
import { Card, ProgressBar } from './ui';

export function LevelCard({ xp, freezes }: { xp: number; freezes: number }) {
  const t = useTheme();
  const tr = useT();
  const info = levelInfo(xp);
  return (
    <Card style={styles.card}>
      <View style={[styles.badge, { backgroundColor: t.primary }]}>
        <Text style={styles.badgeSmall}>{tr('level.short')}</Text>
        <Text style={styles.badgeNum}>{info.level}</Text>
      </View>
      <View style={styles.body}>
        <View style={styles.row}>
          <Text style={[styles.title, { color: t.text }]} numberOfLines={1}>
            {info.title}
          </Text>
          <Text style={[styles.xp, { color: t.sub }]}>
            {info.current}/{info.needed} XP
          </Text>
        </View>
        <ProgressBar progress={info.progress} height={10} />
        <View style={styles.hintRow}>
          <View style={[styles.freeze, { backgroundColor: t.info }]}>
            <Icon3D name="snowflake" size={18} />
          </View>
          <Text style={[styles.hint, { color: t.sub }]}>{tr('level.freezes', { freezes, xp })}</Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  badge: { width: 62, height: 62, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badgeSmall: { color: '#ffffffcc', fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: -1 },
  badgeNum: { color: '#fff', fontFamily: font.display, fontSize: 24, lineHeight: 28 },
  body: { flex: 1, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  title: { fontFamily: font.displaySemi, fontSize: 16, flexShrink: 1 },
  xp: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  freeze: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  hint: { fontSize: 13, flexShrink: 1 },
});
