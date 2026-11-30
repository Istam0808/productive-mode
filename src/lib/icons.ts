import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

/**
 * Объёмные иконки из открытой библиотеки 3dicons (https://3dicons.co, лицензия CC0).
 * Рендеры лежат в assets/icons3d/<имя>.webp — ракурс «dynamic», окраска «color»
 * (у ёлки есть ещё «gradient» и «premium»). Картинки подключает src/components/icon-sources.ts.
 */
export const ICON_NAMES = [
  'bag', 'bell', 'bookmark', 'broom', 'brush', 'bulb', 'calculator', 'calendar', 'camera', 'candle', 'chat', 'chess',
  'clock', 'crown', 'cup', 'file-text', 'fire', 'flash', 'folder', 'gift', 'gift-box', 'gym', 'headphone', 'heart',
  'heart-note', 'lab', 'mail', 'map-pin', 'medal', 'mobile', 'money', 'moon', 'music', 'next', 'notebook', 'palette',
  'pencil', 'puzzle', 'rocket', 'shield', 'snowflake', 'star', 'sun', 'takeaway-cup', 'target', 'tea-cup', 'thumb-down',
  'thumb-up', 'tick', 'travel', 'tree', 'tree-gradient', 'tree-premium', 'trophy', 'wallet', 'zoom',
] as const;

export type IconName = (typeof ICON_NAMES)[number];

/** Плоские векторные глифы для мелких подсказок (чипы быстрого ввода и т. п.). */
export type Glyph = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const LIST_ICONS: IconName[] = [
  'mail', 'travel', 'heart', 'notebook', 'bag', 'gym', 'bulb', 'target',
  'map-pin', 'wallet', 'palette', 'music', 'puzzle', 'folder', 'camera', 'gift',
];

export const HABIT_ICONS: IconName[] = [
  'cup', 'gym', 'notebook', 'candle', 'moon', 'mobile', 'heart', 'sun', 'map-pin', 'bulb', 'pencil', 'music',
  'chat', 'lab', 'broom', 'money', 'heart-note', 'tea-cup', 'headphone', 'file-text', 'calculator', 'camera',
  'brush', 'clock',
];

/** Ёлки, которые вырастают за успешную фокус-сессию (три окраски одной модели). */
export const TREE_ICONS: IconName[] = ['tree', 'tree-gradient', 'tree-premium'];

const NAMES = new Set<string>(ICON_NAMES);

/** Прежние глифы Material Design Icons → иконки 3dicons. */
const LEGACY_GLYPHS: Record<string, IconName> = {
  // списки
  'inbox-arrow-down': 'mail', briefcase: 'travel', 'home-heart': 'heart', 'book-open-variant': 'notebook',
  cart: 'bag', dumbbell: 'gym', 'lightbulb-on': 'bulb', airplane: 'map-pin', cash: 'wallet', palette: 'palette',
  brain: 'puzzle', 'gamepad-variant': 'puzzle', sprout: 'star',
  // привычки
  water: 'cup', run: 'gym', 'book-open-page-variant': 'notebook', meditation: 'candle', 'weather-night': 'moon',
  'cellphone-off': 'mobile', 'food-apple': 'heart', 'arm-flex': 'gym', walk: 'map-pin', 'guitar-acoustic': 'music',
  translate: 'chat', pill: 'lab', bed: 'moon', 'hands-pray': 'heart-note', bike: 'map-pin', swim: 'gym',
  tea: 'tea-cup', school: 'file-text', 'heart-pulse': 'heart', 'notebook-edit': 'pencil',
  // деревья фокуса
  'pine-tree': 'tree-premium', 'palm-tree': 'tree-gradient', cactus: 'tree', flower: 'tree-gradient',
  'flower-tulip': 'tree-gradient', clover: 'tree', mushroom: 'tree-premium', 'flower-poppy': 'tree-gradient',
  'leaf-off': 'tree',
};

/** Самые первые версии хранили эмодзи. */
const LEGACY_EMOJI: Record<string, IconName> = {
  '📥': 'mail', '💼': 'travel', '🏠': 'heart', '📚': 'notebook', '🛒': 'bag', '💪': 'gym', '💡': 'bulb',
  '🎯': 'target', '✈️': 'map-pin', '💰': 'wallet', '🎨': 'palette', '❤️': 'heart', '🧠': 'puzzle', '📁': 'folder',
  '🎮': 'puzzle', '🌱': 'star', '💧': 'cup', '🏃': 'gym', '📖': 'notebook', '🧘': 'candle', '🌙': 'moon',
  '📵': 'mobile', '🍎': 'heart', '🚶': 'map-pin', '✍️': 'pencil', '🎸': 'music', '🇬🇧': 'chat', '💊': 'lab',
  '🛏️': 'moon', '🧹': 'broom', '🙏': 'heart-note', '🥗': 'heart', '📝': 'pencil', '🚴': 'map-pin', '🏊': 'gym',
  '🍵': 'tea-cup', '🎵': 'music', '🌳': 'tree', '🌲': 'tree-premium', '🌴': 'tree-gradient', '🌵': 'tree',
  '🎄': 'tree', '🌸': 'tree-gradient', '🌻': 'tree-gradient', '🍀': 'tree', '🌷': 'tree-gradient',
  '🍄': 'tree-premium', '🥀': 'tree',
};

export function isIconName(value: unknown): value is IconName {
  return typeof value === 'string' && NAMES.has(value);
}

/** Иконка из сохранённых данных: новое имя, прежний глиф или эмодзи. */
export function toIcon(value: string | undefined, fallback: IconName): IconName {
  if (!value) return fallback;
  if (isIconName(value)) return value;
  return LEGACY_GLYPHS[value] ?? LEGACY_EMOJI[value] ?? LEGACY_EMOJI[value.replace(/️/g, '')] ?? fallback;
}
