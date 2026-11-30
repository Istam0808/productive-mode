import Ionicons from '@expo/vector-icons/Ionicons';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';
import { radius, useTheme } from '@/theme';
import type { IconName } from './ui';

/*
 * Liquid Glass (iOS 26+). Стекло — только для плавающих элементов управления: кнопок шапки,
 * переключателей, строки ввода. На Android, старых iOS и при «Понижении прозрачности»
 * вместо стекла рисуется плотная полупрозрачная подложка.
 */

const NATIVE_GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

let reduceTransparency = false;
const listeners = new Set<() => void>();
const notify = (v: boolean) => {
  reduceTransparency = v;
  listeners.forEach((l) => l());
};
if (NATIVE_GLASS) {
  void AccessibilityInfo.isReduceTransparencyEnabled().then(notify);
  AccessibilityInfo.addEventListener('reduceTransparencyChanged', notify);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const snapshot = () => NATIVE_GLASS && !reduceTransparency;

export function useGlass(): boolean {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function Glass({
  children,
  style,
  tint,
  interactive,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** цвет стекла (например, для главной кнопки) */
  tint?: ColorValue;
  interactive?: boolean;
}) {
  const t = useTheme();
  const glass = useGlass();
  if (glass) {
    return (
      <GlassView style={style} glassEffectStyle="regular" tintColor={tint} isInteractive={interactive}>
        {children}
      </GlassView>
    );
  }
  return (
    <View
      style={[
        {
          // на Android тень (elevation) просвечивает сквозь полупрозрачный фон — там подложка плотная
          backgroundColor: tint ?? (Platform.OS === 'android' ? t.card : t.glassFallback),
          borderColor: t.border,
          borderWidth: tint ? 0 : StyleSheet.hairlineWidth,
        },
        !t.dark && styles.fallbackShadow,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Круглая стеклянная кнопка для шапки экрана. */
export function GlassButton({
  icon,
  onPress,
  label,
  color,
  tint,
  text,
}: {
  icon?: IconName;
  onPress: () => void;
  label: string;
  color?: string;
  tint?: string;
  /** текст вместо/рядом с иконкой — кнопка становится «пилюлей» */
  text?: string;
}) {
  const t = useTheme();
  const fg = color ?? (tint ? '#fff' : t.text);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => pressed && { transform: [{ scale: 0.94 }] }}
    >
      <Glass interactive tint={tint} style={[styles.button, text ? styles.pill : null]}>
        {icon ? <Ionicons name={icon} size={text ? 17 : 21} color={fg} /> : null}
        {text ? <Text style={[styles.pillText, { color: fg }]}>{text}</Text> : null}
      </Glass>
    </Pressable>
  );
}

/** Сегментный переключатель на стекле. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  style,
  stretch,
}: {
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
  /** растянуть на всю ширину, сегменты поровну */
  stretch?: boolean;
}) {
  const t = useTheme();
  return (
    <Glass style={[styles.segment, stretch && { alignSelf: 'stretch' }, style]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.segBtn, stretch && { flex: 1, paddingHorizontal: 6 }, on && { backgroundColor: t.primary }]}
          >
            {o.icon ? <Ionicons name={o.icon} size={15} color={on ? '#fff' : t.sub} /> : null}
            <Text style={[styles.segText, { color: on ? '#fff' : t.text }]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </Glass>
  );
}

const styles = StyleSheet.create({
  fallbackShadow: { shadowColor: '#1B1640', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  button: { minWidth: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  pill: { paddingHorizontal: 14 },
  pillText: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  segment: { flexDirection: 'row', borderRadius: radius.pill, padding: 4, gap: 2 },
  segBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: radius.pill },
  segText: { fontSize: 14, fontWeight: '700' },
});
