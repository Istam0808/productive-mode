import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import type { Glyph } from '@/lib/icons';
import { elevation, font, radius, typeScale, useTheme } from '@/theme';
import { Icon3D } from './Icon3D';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Плотная карточка контента. Тень в светлой теме, тонкая обводка в тёмной. */
export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const t = useTheme();
  const base = [styles.card, { backgroundColor: t.card, borderColor: t.dark ? t.border : 'transparent' }, elevation(t), style];
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && styles.pressed]}>
        {children}
      </Pressable>
    );
  }
  return <View style={base}>{children}</View>;
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Text style={[typeScale.largeTitle, { color: t.text }, style]}>{children}</Text>;
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Text style={[styles.label, { color: t.sub }, style]}>{children}</Text>;
}

/** Небольшая надпись капсом над заголовком. */
export function Eyebrow({ children, color, style }: { children: ReactNode; color?: string; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Text style={[typeScale.eyebrow, { color: color ?? t.sub }, style]}>{children}</Text>;
}

export function SectionHeader({ title, right, color, count }: { title: string; right?: ReactNode; color?: string; count?: number }) {
  const t = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionLeft}>
        <Text style={[styles.sectionTitle, { color: color ?? t.text }]} numberOfLines={1}>
          {title}
        </Text>
        {count !== undefined ? (
          <View style={[styles.count, { backgroundColor: color ? `${color}1F` : t.cardAlt }]}>
            <Text style={[styles.countText, { color: color ?? t.sub }]}>{count}</Text>
          </View>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  color,
  icon,
  glyph,
  small,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  color?: string;
  icon?: IconName;
  /** глиф Material Design Icons (например, иконка списка) — окрашен в color */
  glyph?: Glyph;
  small?: boolean;
}) {
  const t = useTheme();
  const c = color ?? t.primary;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.chip,
        small && styles.chipSmall,
        {
          backgroundColor: selected ? c : t.card,
          borderColor: selected ? c : t.border,
        },
        pressed && styles.pressed,
      ]}
    >
      {icon ? <Ionicons name={icon} size={small ? 13 : 15} color={selected ? '#fff' : t.sub} /> : null}
      {glyph ? <MaterialCommunityIcons name={glyph} size={small ? 14 : 17} color={selected ? '#fff' : c} /> : null}
      <Text style={[styles.chipText, small && { fontSize: 13 }, { color: selected ? '#fff' : t.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  style,
  disabled,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const t = useTheme();
  const bg = variant === 'primary' ? t.primary : variant === 'danger' ? t.dangerSoft : variant === 'secondary' ? t.primarySoft : 'transparent';
  const fg = variant === 'primary' ? t.onPrimary : variant === 'danger' ? t.danger : t.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg },
        variant === 'primary' && !t.dark && { shadowColor: t.primary, shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
        disabled && { opacity: 0.4 },
        pressed && styles.pressed,
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={19} color={fg} /> : null}
      <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  color,
  size = 22,
  bg,
  label,
}: {
  icon: IconName;
  onPress: () => void;
  color?: string;
  size?: number;
  bg?: string;
  label?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityLabel={label}
      accessibilityRole="button"
      style={({ pressed }) => [styles.iconButton, { backgroundColor: bg ?? 'transparent', opacity: pressed ? 0.6 : 1 }]}
    >
      <Ionicons name={icon} size={size} color={color ?? t.text} />
    </Pressable>
  );
}

export function ProgressBar({ progress, color, height = 8, track }: { progress: number; color?: string; height?: number; track?: string }) {
  const t = useTheme();
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? t.cardAlt, overflow: 'hidden' }}>
      <View
        style={{
          width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`,
          height: '100%',
          borderRadius: height,
          backgroundColor: color ?? t.primary,
        }}
      />
    </View>
  );
}

export function EmptyState({
  icon,
  color,
  title,
  text,
  children,
}: {
  icon: Glyph;
  color?: string;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      <Icon3D name={icon} color={color ?? t.primary} size={76} style={styles.emptyIcon} />
      <Text style={[styles.emptyTitle, { color: t.text }]}>{title}</Text>
      {text ? <Text style={[styles.emptyText, { color: t.sub }]}>{text}</Text> : null}
      {children}
    </View>
  );
}

export function Row({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.border, marginVertical: 4 }} />;
}

const styles = StyleSheet.create({
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.92 },
  card: {
    borderRadius: radius.lg,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: { fontSize: 13, fontWeight: '500' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 28,
    marginBottom: 12,
    paddingHorizontal: 2,
    gap: 12,
  },
  sectionLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  sectionTitle: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 22, letterSpacing: -0.3 },
  count: { minWidth: 24, height: 22, borderRadius: 11, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center' },
  countText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipSmall: { paddingHorizontal: 11, height: 30 },
  chipText: { fontSize: 14, fontWeight: '600' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 22,
    minHeight: 54,
    borderRadius: radius.pill,
  },
  buttonText: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
  iconButton: { padding: 6, borderRadius: 999 },
  empty: { alignItems: 'center', paddingVertical: 32, paddingHorizontal: 24, gap: 8 },
  emptyIcon: { marginBottom: 10 },
  emptyTitle: { fontFamily: font.displaySemi, fontSize: 18, lineHeight: 24, textAlign: 'center', letterSpacing: -0.3 },
  emptyText: { fontSize: 14, textAlign: 'center', lineHeight: 20, maxWidth: 300 },
});
