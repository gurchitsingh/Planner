/** Minutes. Breaks come on top of the study time and split it into equal parts. */
export type Session = { length: number; breaks: number; rest: number };
export const DIAL = { min: 5, max: 180, step: 5 };
export const REST = { min: 5, max: 30, step: 5 };
const MIN = 60000;

/** Every part of study lasts at least 5 minutes. */
export const maxBreaks = (length: number) => Math.min(6, Math.floor(length / 5) - 1);
export const fullTime = (s: Session) => s.length + s.breaks * s.rest;

/** Where a session stands after `ms` on the clock, breaks included. `studied` never counts a break. */
export function focusAt(s: Session, ms: number) {
  const part = (s.length * MIN) / (s.breaks + 1), rest = s.rest * MIN, lap = part + rest;
  const at = Math.min(Math.max(0, ms), fullTime(s) * MIN);
  const index = Math.min(s.breaks, Math.floor(at / lap)), into = at - index * lap;
  const onBreak = into >= part && index < s.breaks;
  const studied = index * part + Math.min(into, part);
  return { onBreak, index, studied, left: onBreak ? lap - into : part - into, span: onBreak ? rest : part, breakEnds: (index + 1) * lap, done: ms >= fullTime(s) * MIN };
}

/** Minutes for a point on the dial, measured from its centre. A drag stops at the top instead of jumping between least and most. */
export function dialMinutes(dx: number, dy: number, from: number | null) {
  const turn = ((Math.atan2(dx, -dy) / (2 * Math.PI)) + 1) % 1;
  if (from !== null && Math.abs(turn - from / DIAL.max) > 0.5) return from > DIAL.max / 2 ? DIAL.max : DIAL.min;
  return Math.min(DIAL.max, Math.max(DIAL.min, Math.round((turn * DIAL.max) / DIAL.step) * DIAL.step));
}
