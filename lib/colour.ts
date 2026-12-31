import type { CSSProperties } from 'react';

/** One colour for each part of the day. The whole app takes the colour of the part it is now. */
export const TINTS = { morning: '#ffb84d', free: '#5fb0ff', allday: '#45d3b4', evening: '#ff8562', night: '#93a1ff' } as const;
export type Part = keyof typeof TINTS;
/** Morning until 11, free time until 5 pm, evening until 8 pm, then night. */
export const partOfDay = (hour: number): Part => (hour < 11 ? 'morning' : hour < 17 ? 'free' : hour < 20 ? 'evening' : 'night');
export const GYM_TINTS = { push: TINTS.evening, pull: TINTS.free, legs: TINTS.morning, rest: TINTS.allday };
export const tint = (c: string) => ({ '--tint': c }) as CSSProperties;
