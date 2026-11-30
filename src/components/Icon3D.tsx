import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Glyph } from '@/lib/icons';
import { useTheme } from '@/theme';

/* ───────────── цвет ───────────── */

function rgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Смешивает цвет с белым (amount > 0) или чёрным (amount < 0). */
export function shade(hex: string, amount: number): string {
  const target = amount > 0 ? 255 : 0;
  const k = Math.abs(amount);
  const [r, g, b] = rgb(hex).map((c) => Math.round(c + (target - c) * k));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function alpha(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/* ───────────── иконка ───────────── */

interface Props {
  name: Glyph;
  color: string;
  size?: number;
  /**
   * solid — объёмная градиентная плитка с бликом и цветной тенью (основной вид);
   * soft — светлая подложка с цветным глифом (для плотных списков);
   * glyph — только глиф без подложки.
   */
  variant?: 'solid' | 'soft' | 'glyph';
  /** приглушённая (например, невыполненная привычка или неполученное достижение) */
  muted?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Объёмная иконка: скруглённый квадрат («squircle») с вертикальным градиентом,
 * стеклянным бликом сверху, затемнением снизу и белым глифом с мягкой тенью.
 */
export function Icon3D({ name, color, size = 44, variant = 'solid', muted, style }: Props) {
  const t = useTheme();
  const id = useId().replace(/:/g, '');
  const base = muted ? (t.dark ? '#3A3A48' : '#B9B9C8') : color;
  const r = size * 0.3;
  const glyphSize = Math.round(size * (variant === 'glyph' ? 1 : 0.56));

  if (variant === 'glyph') {
    return <MaterialCommunityIcons name={name} size={size} color={base} style={style as never} />;
  }

  if (variant === 'soft') {
    return (
      <View
        style={[
          styles.center,
          { width: size, height: size, borderRadius: r, backgroundColor: alpha(base, t.dark ? 0.22 : 0.14) },
          style,
        ]}
      >
        <MaterialCommunityIcons name={name} size={glyphSize} color={muted ? t.faint : t.dark ? shade(base, 0.25) : shade(base, -0.08)} />
      </View>
    );
  }

  const top = shade(base, t.dark ? 0.18 : 0.32);
  const bottom = shade(base, -0.22);
  const small = size < 30;
  return (
    <View
      style={[
        styles.center,
        {
          width: size,
          height: size,
          borderRadius: r,
          boxShadow: muted
            ? undefined
            : `0 ${Math.round(size * 0.12)}px ${Math.round(size * 0.28)}px ${alpha(base, t.dark ? 0.45 : 0.38)}`,
        },
        style,
      ]}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`${id}-bg`} x1="0" y1="0" x2="0.35" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
          <RadialGradient id={`${id}-gloss`} cx="0.32" cy="0.05" rx="0.85" ry="0.62">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={small ? 0.35 : 0.55} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={`${id}-depth`} x1="0" y1="0.55" x2="0" y2="1">
            <Stop offset="0" stopColor="#000000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.16} />
          </LinearGradient>
        </Defs>
        <Rect width={size} height={size} rx={r} fill={`url(#${id}-bg)`} />
        <Rect width={size} height={size} rx={r} fill={`url(#${id}-depth)`} />
        <Rect width={size} height={size} rx={r} fill={`url(#${id}-gloss)`} />
        {!small ? (
          <Rect
            x={0.75}
            y={0.75}
            width={size - 1.5}
            height={size - 1.5}
            rx={r - 0.75}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={0.35}
            strokeWidth={1}
          />
        ) : null}
      </Svg>
      <MaterialCommunityIcons
        name={name}
        size={glyphSize}
        color="#FFFFFF"
        style={{
          textShadowColor: alpha(shade(base, -0.5), 0.45),
          textShadowOffset: { width: 0, height: Math.max(1, size * 0.03) },
          textShadowRadius: Math.max(1, size * 0.05),
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
