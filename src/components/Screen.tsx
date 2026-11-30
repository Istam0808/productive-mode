import type { ReactNode, Ref } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View, type ScrollViewInstance, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type AuroraName, typeScale, useTheme } from '@/theme';
import { Aurora } from './Aurora';

/**
 * Экран с прокруткой. На iOS отступы под статус-бар и панель вкладок система ставит сама
 * (contentInsetAdjustmentBehavior), на Android — верхний отступ добавляем вручную.
 */
export function Screen({
  aurora,
  children,
  contentStyle,
  scrollRef,
}: {
  aurora?: AuroraName;
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  scrollRef?: Ref<ScrollViewInstance>;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      <ScrollView
        ref={scrollRef}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingTop: Platform.OS === 'ios' ? 2 : insets.top + 8 }, contentStyle]}
      >
        {aurora ? <Aurora name={aurora} /> : null}
        {children}
      </ScrollView>
    </View>
  );
}

/**
 * Шапка раздела. Сверху — надпись капсом и стеклянные кнопки, ниже — крупный заголовок на всю ширину,
 * чтобы длинные слова («Привычки», «Добрый вечер») не сжимались кнопками.
 */
export function ScreenHeader({
  eyebrow,
  title,
  actions,
  eyebrowColor,
  children,
}: {
  eyebrow?: string;
  title: string;
  actions?: ReactNode;
  eyebrowColor?: string;
  /** строка под заголовком */
  children?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <Text style={[typeScale.eyebrow, styles.eyebrow, { color: eyebrowColor ?? t.sub }]} numberOfLines={2}>
          {eyebrow ?? ''}
        </Text>
        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </View>
      <Text style={[typeScale.largeTitle, { color: t.text }]} numberOfLines={2}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 40 },
  header: { marginBottom: 20, gap: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 46 },
  eyebrow: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
