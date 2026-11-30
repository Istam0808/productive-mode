import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Glyph } from '@/lib/icons';
import { useTheme } from '@/theme';
import { Icon3D } from './Icon3D';

interface ToastItem {
  id: number;
  text: string;
  icon?: Glyph;
  color?: string;
}

let counter = 0;
const listeners = new Set<(t: ToastItem) => void>();

/** Короткое всплывающее сообщение внутри приложения (XP, достижения, подсказки). */
export function showToast(text: string, icon?: Glyph, color?: string): void {
  const item = { id: ++counter, text, icon, color };
  listeners.forEach((l) => l(item));
}

export function ToastHost() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [queue, setQueue] = useState<ToastItem[]>([]);
  const current = queue[0];
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const l = (t: ToastItem) => setQueue((q) => [...q.slice(-3), t]);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  useEffect(() => {
    if (!current) return;
    anim.setValue(0);
    Animated.sequence([
      Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 7 }),
      Animated.delay(1700),
      Animated.timing(anim, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(() => setQueue((q) => q.slice(1)));
  }, [current, anim]);

  if (!current) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center' }]}>
      <Animated.View
        style={[
          styles.toast,
          {
            top: insets.top + 8,
            paddingLeft: current.icon ? 8 : 18,
            backgroundColor: theme.dark ? '#2B2B36' : '#1C1C24',
            opacity: anim,
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }, { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
          },
        ]}
      >
        {current.icon ? <Icon3D name={current.icon} color={current.color ?? theme.primary} size={28} /> : null}
        <Text style={styles.text} numberOfLines={2}>
          {current.text}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 8,
    paddingRight: 18,
    paddingVertical: 8,
    minHeight: 44,
    borderRadius: 999,
    maxWidth: '90%',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  text: { color: '#fff', fontSize: 15, fontWeight: '600', flexShrink: 1 },
});
