import { common } from './common.ts';
import { lib } from './lib.ts';
import { screens } from './screens.ts';

export const STRINGS = { ...common, ...lib, ...screens };
export type StringKey = keyof typeof STRINGS;
