import { Image, StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import type { IconName } from '@/lib/icons';
import { useTheme } from '@/theme';
import { ICON_SOURCES } from './icon-sources';

interface Props {
  name: IconName;
  size?: number;
  /** приглушённая: неполученное достижение, засохшая ёлка, невыбранный вариант */
  muted?: boolean;
  style?: StyleProp<ImageStyle>;
}

/**
 * Объёмная иконка из библиотеки 3dicons. Без muted это просто картинка,
 * поэтому её можно ставить и внутрь <Text> рядом со словами.
 */
export function Icon3D({ name, size = 44, muted, style }: Props) {
  const t = useTheme();
  const box = { width: size, height: size };
  const source = ICON_SOURCES[name];

  if (!muted) return <Image source={source} style={[box, style]} resizeMode="contain" />;

  // Серый силуэт поверх полупрозрачного оригинала: цвет уходит, объём остаётся.
  return (
    <View style={[box, style as StyleProp<ViewStyle>]}>
      <Image source={source} style={[box, styles.faded]} resizeMode="contain" />
      {/* размер задаём явно: иначе RN берёт его из файла (240 pt) и силуэт вылезает за рамку */}
      <Image source={source} style={[box, styles.veil, { tintColor: t.dark ? '#4B4B5C' : '#BDBDCB' }]} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  faded: { opacity: 0.55 },
  veil: { position: 'absolute', left: 0, top: 0, opacity: 0.72 },
});
