import { StyleSheet, Text, View } from 'react-native';
import { addDays, parseDay, WEEK_ORDER, WEEKDAYS_SHORT } from '@/lib/dates';
import type { DayKey } from '@/lib/types';
import { useTheme } from '@/theme';

export function BarChart({ data, color, unit = '' }: { data: { label: string; value: number; highlight?: boolean }[]; color: string; unit?: string }) {
  const t = useTheme();
  const max = Math.max(1, ...data.map((x) => x.value));
  return (
    <View style={styles.bars}>
      {data.map((x, i) => (
        <View key={i} style={styles.barCol}>
          <Text style={[styles.barValue, { color: x.value ? t.text : t.faint }]}>
            {x.value}
            {x.value && unit ? unit : ''}
          </Text>
          <View style={[styles.barTrack, { backgroundColor: t.cardAlt }]}>
            <View style={{ height: `${(x.value / max) * 100}%`, backgroundColor: x.highlight ? color : `${color}99`, borderRadius: 8 }} />
          </View>
          <Text style={[styles.barLabel, { color: x.highlight ? t.primary : t.sub }]}>{x.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Тепловая карта активности за N недель (как контрибуции на GitHub). */
export function Heatmap({ today, weeks = 17, value, color }: { today: DayKey; weeks?: number; value: (k: DayKey) => number; color: string }) {
  const t = useTheme();
  // последний столбец — текущая неделя (с понедельника)
  const dow = (parseDay(today).getDay() + 6) % 7; // 0 = понедельник
  const start = addDays(today, -dow - (weeks - 1) * 7);
  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, r) => addDays(start, w * 7 + r)));
  const values = cols.flat().map((k) => (k <= today ? value(k) : 0));
  const max = Math.max(1, ...values);
  const level = (v: number) => (v === 0 ? 0 : v / max < 0.25 ? 1 : v / max < 0.5 ? 2 : v / max < 0.75 ? 3 : 4);
  const alpha = ['', '40', '70', 'b0', 'ff'];
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      <View style={{ gap: 3, marginRight: 2 }}>
        {WEEK_ORDER.map((d, i) => (
          <Text key={d} style={[styles.hmLabel, { color: t.faint, opacity: i % 2 === 0 ? 1 : 0 }]}>
            {WEEKDAYS_SHORT[d]}
          </Text>
        ))}
      </View>
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
        {cols.map((col, ci) => (
          <View key={ci} style={{ gap: 3 }}>
            {col.map((k) => {
              const future = k > today;
              const lv = future ? 0 : level(value(k));
              return (
                <View
                  key={k}
                  style={[
                    styles.cell,
                    {
                      backgroundColor: lv ? `${color}${alpha[lv]}` : t.cardAlt,
                      opacity: future ? 0.3 : 1,
                      borderWidth: k === today ? 1.5 : 0,
                      borderColor: t.text,
                    },
                  ]}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', justifyContent: 'space-between', gap: 6, height: 170, alignItems: 'flex-end' },
  barCol: { flex: 1, alignItems: 'center', gap: 6, height: '100%' },
  barValue: { fontSize: 11, fontWeight: '700' },
  barTrack: { flex: 1, width: '70%', borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  barLabel: { fontSize: 12, fontWeight: '600' },
  hmLabel: { fontSize: 9, height: 13, lineHeight: 13 },
  cell: { width: 13, height: 13, borderRadius: 3.5 },
});
