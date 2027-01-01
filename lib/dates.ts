// Dates are plain "YYYY-MM-DD" strings in the phone's own time zone.
const DAY = 86400000;
const toMs = (d: string) => Date.parse(d + 'T00:00:00Z');
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function todayLocal(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
export const addDays = (d: string, n: number) => fromMs(toMs(d) + n * DAY);
export const daysUntil = (today: string, date: string) => Math.max(0, (toMs(date) - toMs(today)) / DAY);
export const weekday = (d: string) => new Date(toMs(d)).getUTCDay(); // 0 = Sunday
export const mondayOf = (d: string) => addDays(d, -((weekday(d) + 6) % 7));
export function rangeOf(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
export const fmt = (d: string, o: Intl.DateTimeFormatOptions) =>
  new Date(toMs(d)).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
export const shortDate = (d: string) => fmt(d, { day: 'numeric', month: 'short' });

export type PeriodType = 'week' | 'month' | 'quarter' | 'half' | 'year';
export type Period = { type: PeriodType; key: string; from: string; to: string; label: string };

export function periodOf(type: PeriodType, d: string): Period {
  const y = d.slice(0, 4);
  const m = Number(d.slice(5, 7));
  const monthEnd = (mm: number) => fromMs(Date.UTC(Number(y), mm, 0));
  const pad = (n: number) => String(n).padStart(2, '0');
  if (type === 'week') {
    const from = mondayOf(d);
    const to = addDays(from, 6);
    return { type, key: 'w' + from, from, to, label: `${shortDate(from)} to ${shortDate(to)}` };
  }
  if (type === 'month') {
    const from = `${y}-${pad(m)}-01`;
    return { type, key: 'm' + d.slice(0, 7), from, to: monthEnd(m), label: fmt(from, { month: 'long', year: 'numeric' }) };
  }
  if (type === 'quarter') {
    const q = Math.ceil(m / 3);
    const from = `${y}-${pad(q * 3 - 2)}-01`;
    const to = monthEnd(q * 3);
    return { type, key: `q${y}-${q}`, from, to, label: `${fmt(from, { month: 'short' })} to ${fmt(to, { month: 'short', year: 'numeric' })}` };
  }
  if (type === 'half') {
    const h = m > 6 ? 2 : 1;
    const from = `${y}-${pad(h * 6 - 5)}-01`;
    const to = monthEnd(h * 6);
    return { type, key: `h${y}-${h}`, from, to, label: `${fmt(from, { month: 'short' })} to ${fmt(to, { month: 'short', year: 'numeric' })}` };
  }
  return { type, key: 'y' + y, from: `${y}-01-01`, to: `${y}-12-31`, label: y };
}
export const shiftPeriod = (p: Period, dir: 1 | -1) =>
  periodOf(p.type, dir === 1 ? addDays(p.to, 1) : addDays(p.from, -1));
