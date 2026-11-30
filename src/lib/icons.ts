import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

/**
 * Иконки вместо эмодзи: глифы Material Design Icons (≈7 000 штук, входят в @expo/vector-icons).
 * Объём им придаёт компонент Icon3D — градиентная плитка с бликом и цветной тенью.
 */
export type Glyph = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const LIST_ICONS: Glyph[] = [
  'inbox-arrow-down', 'briefcase', 'home-heart', 'book-open-variant', 'cart', 'dumbbell', 'lightbulb-on', 'target',
  'airplane', 'cash', 'palette', 'heart', 'brain', 'folder', 'gamepad-variant', 'sprout',
];

export const HABIT_ICONS: Glyph[] = [
  'water', 'run', 'book-open-page-variant', 'meditation', 'weather-night', 'cellphone-off', 'food-apple', 'arm-flex',
  'walk', 'brain', 'pencil', 'guitar-acoustic', 'translate', 'pill', 'bed', 'broom', 'cash', 'hands-pray', 'bike',
  'swim', 'tea', 'music', 'school', 'heart-pulse',
];

/** Деревья, которые вырастают за успешную фокус-сессию. */
export const TREE_ICONS: Glyph[] = [
  'tree', 'pine-tree', 'palm-tree', 'cactus', 'flower', 'flower-tulip', 'clover', 'mushroom', 'sprout', 'flower-poppy',
];
export const TREE_COLORS = ['#22C55E', '#16A34A', '#10B981', '#84CC16', '#EC4899', '#F43F5E', '#14B8A6', '#F59E0B', '#4ADE80', '#EF4444'];
export const WILTED_ICON: Glyph = 'leaf-off';

/** Старые данные хранили эмодзи — переводим их в глифы при загрузке. */
const EMOJI_TO_ICON: Record<string, Glyph> = {
  '📥': 'inbox-arrow-down', '💼': 'briefcase', '🏠': 'home-heart', '📚': 'book-open-variant', '🛒': 'cart',
  '💪': 'arm-flex', '💡': 'lightbulb-on', '🎯': 'target', '✈️': 'airplane', '💰': 'cash', '🎨': 'palette',
  '❤️': 'heart', '🧠': 'brain', '📁': 'folder', '🎮': 'gamepad-variant', '🌱': 'sprout',
  '💧': 'water', '🏃': 'run', '📖': 'book-open-page-variant', '🧘': 'meditation', '🌙': 'weather-night',
  '📵': 'cellphone-off', '🍎': 'food-apple', '🚶': 'walk', '✍️': 'pencil', '🎸': 'guitar-acoustic',
  '🇬🇧': 'translate', '💊': 'pill', '🛏️': 'bed', '🧹': 'broom', '🙏': 'hands-pray', '🥗': 'food-apple',
  '📝': 'notebook-edit', '🚴': 'bike', '🏊': 'swim', '🍵': 'tea', '🎵': 'music',
  '🌳': 'tree', '🌲': 'pine-tree', '🌴': 'palm-tree', '🌵': 'cactus', '🎄': 'pine-tree', '🌸': 'flower',
  '🌻': 'flower', '🍀': 'clover', '🌷': 'flower-tulip', '🍄': 'mushroom', '🥀': 'leaf-off',
};

/** Возвращает глиф для старого эмодзи или само значение, если это уже глиф. */
export function toGlyph(value: string | undefined, fallback: Glyph): Glyph {
  if (!value) return fallback;
  const mapped = EMOJI_TO_ICON[value] ?? EMOJI_TO_ICON[value.replace(/️/g, '')];
  if (mapped) return mapped;
  return /^[a-z0-9-]+$/.test(value) ? (value as Glyph) : fallback;
}
