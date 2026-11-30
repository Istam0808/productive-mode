import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { AURORA, type AuroraName, useTheme } from '@/theme';

/** Над видимой областью — запас, чтобы при оттягивании списка вниз сияние не обрывалось. */
const OVERSCROLL = 280;

/**
 * Мягкое цветное «сияние» под шапкой раздела. Три размытых пятна — у каждого раздела свои цвета.
 * Даёт стеклянным кнопкам и панели вкладок что преломлять. Внизу плавно растворяется в фоне.
 */
export function Aurora({ name, height = 460 }: { name: AuroraName; height?: number }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [a, b, c] = AURORA[name];
  const o = t.dark ? 0.38 : 0.42;
  const h = height + OVERSCROLL;
  // пятна живут в верхней видимой части; доля высоты, где начинается видимая область
  const top = OVERSCROLL / h;
  const y = (k: number) => `${Math.round((top + k * (1 - top)) * 100)}%`;
  const blob = (id: string, color: string, cx: string, cy: string, r: string, k = 1) => (
    <RadialGradient id={`${name}-${id}`} cx={cx} cy={cy} rx={r} ry={r} fx={cx} fy={cy}>
      <Stop offset="0" stopColor={color} stopOpacity={o * k} />
      <Stop offset="0.55" stopColor={color} stopOpacity={o * k * 0.35} />
      <Stop offset="1" stopColor={color} stopOpacity={0} />
    </RadialGradient>
  );
  return (
    <View style={[styles.wrap, { top: -OVERSCROLL, height: h }]} pointerEvents="none">
      <Svg width={width} height={h}>
        <Defs>
          {blob('a', a, '6%', y(0.12), '60%')}
          {blob('b', b, '96%', y(0.05), '55%', 0.9)}
          {blob('c', c, '55%', y(0.42), '42%', 0.75)}
          <LinearGradient id={`${name}-fade`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={String(top + (1 - top) * 0.45)} stopColor={t.bg} stopOpacity={0} />
            <Stop offset="1" stopColor={t.bg} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={h} fill={`url(#${name}-a)`} />
        <Rect x={0} y={0} width={width} height={h} fill={`url(#${name}-b)`} />
        <Rect x={0} y={0} width={width} height={h} fill={`url(#${name}-c)`} />
        <Rect x={0} y={0} width={width} height={h} fill={`url(#${name}-fade)`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0 },
});
