/** What was eaten in a day. Amounts are in the units listed below. */
export type Food = Record<string, number>;
export type Nutrient = { id: string; name: string; unit: 'kcal' | 'g' | 'mg' | 'mcg'; match: RegExp };
const N = (id: string, name: string, unit: Nutrient['unit'], match: string): Nutrient => ({ id, name, unit, match: new RegExp(`(?<![a-z])(?:${match})(?![a-z])`, 'gi') });

export const MACROS: Nutrient[] = [
  N('kcal', 'Calories', 'kcal', '(?:total )?(?:calories|calorie|kcals?|cals?|energy)(?! (?:from|burn|burned|goal|left|remaining))'),
  N('protein', 'Protein', 'g', 'proteins?'),
  N('carbs', 'Carbs', 'g', '(?<!net )(?:carbs?|carbohydrates?|carbohydrt)'),
  N('fat', 'Fat', 'g', '(?<!(?:saturated|sat|sat\\.|trans|unsaturated|monounsaturated|polyunsaturated|mono|poly|from|body)[ -])(?:fats?|lipids?)(?! ?(?:burn|%))'),
];
export const MICROS: Nutrient[] = [
  N('fibre', 'Fibre', 'g', '(?:dietary )?(?:fibre|fiber)s?'),
  N('sugar', 'Sugar', 'g', '(?<!added )sugars?'),
  N('satfat', 'Saturated fat', 'g', '(?:saturated|sat\\.?)(?: fats?)?'),
  N('transfat', 'Trans fat', 'g', 'trans(?:[ -]fats?)?'),
  N('omega3', 'Omega-3', 'g', 'omega[ -]?3'),
  N('cholesterol', 'Cholesterol', 'mg', 'cholesterol|cholest\\.?'),
  N('sodium', 'Sodium', 'mg', 'sodium'),
  N('potassium', 'Potassium', 'mg', 'potassium|potass\\.?'),
  N('calcium', 'Calcium', 'mg', 'calcium'),
  N('iron', 'Iron', 'mg', 'iron'),
  N('magnesium', 'Magnesium', 'mg', 'magnesium'),
  N('zinc', 'Zinc', 'mg', 'zinc'),
  N('phosphorus', 'Phosphorus', 'mg', 'phosphorus'),
  N('selenium', 'Selenium', 'mcg', 'selenium'),
  N('vita', 'Vitamin A', 'mcg', '(?:vitamin|vit\\.?) a'),
  N('vitb1', 'Vitamin B1', 'mg', '(?:vitamin|vit\\.?) b-?1|thiamine?'),
  N('vitb2', 'Vitamin B2', 'mg', '(?:vitamin|vit\\.?) b-?2|riboflavin'),
  N('vitb3', 'Vitamin B3', 'mg', '(?:vitamin|vit\\.?) b-?3|niacin'),
  N('vitb6', 'Vitamin B6', 'mg', '(?:vitamin|vit\\.?) b-?6'),
  N('folate', 'Folate', 'mcg', 'folate|folic acid|(?:vitamin|vit\\.?) b-?9'),
  N('vitb12', 'Vitamin B12', 'mcg', '(?:vitamin|vit\\.?) b-?12'),
  N('vitc', 'Vitamin C', 'mg', '(?:vitamin|vit\\.?) c'),
  N('vitd', 'Vitamin D', 'mcg', '(?:vitamin|vit\\.?) d-?[23]?'),
  N('vite', 'Vitamin E', 'mg', '(?:vitamin|vit\\.?) e'),
  N('vitk', 'Vitamin K', 'mcg', '(?:vitamin|vit\\.?) k'),
];
export const NUTRIENTS = [...MACROS, ...MICROS];

/** A piece of text in a PDF, with where it starts and ends across the page. */
export type Cell = { x: number; end: number; s: string };
export type Line = Cell[];
const textOf = (l: Line) => l.map((c) => c.s).join(' ').replace(/\s+/g, ' ').trim();

const UNITS = 'kcal|cal|kj|mcg|µg|μg|ug|mg|g|iu';
const NUMBER = `(\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:(${UNITS})(?![a-z]))?(?!\\s*%|[\\d.,]*\\d)`;
const IN_G: Record<string, number> = { g: 1, mg: 1e-3, mcg: 1e-6, 'µg': 1e-6, 'μg': 1e-6, ug: 1e-6 };
/** A number in the unit this nutrient is kept in, or nothing when it cannot be turned into it. */
function inUnit(n: Nutrient, raw: string, unit = ''): number | null {
  const v = Number(raw.replace(/,/g, '')), u = unit.toLowerCase();
  if (!Number.isFinite(v)) return null;
  let out = v;
  if (n.id === 'kcal') { if (u && !['kcal', 'cal', 'kj'].includes(u)) return null; if (u === 'kj') out = v / 4.184; }
  else if (u === 'iu') { if (n.id !== 'vitd') return null; out = v / 40; }
  else if (u) { if (!IN_G[u]) return null; out = (v * IN_G[u]) / IN_G[n.unit]; }
  return Number(out.toFixed(n.id === 'kcal' ? 0 : 2));
}
type Label = { n: Nutrient; at: number; end: number };
/** Nutrient names in a line, in order. Where two overlap, the longer one is right. */
function labels(s: string): Label[] {
  const all = NUTRIENTS.flatMap((n) => [...s.matchAll(n.match)].map((m) => ({ n, at: m.index, end: m.index + m[0].length })));
  return all.filter((a) => !all.some((b) => b !== a && b.at < a.end && a.at < b.end && b.end - b.at > a.end - a.at)).sort((a, b) => a.at - b.at)
    .filter((a, i, l) => !i || a.at >= l[i - 1].end);
}
const numbers = (s: string) => [...s.matchAll(new RegExp(`(?<![\\w.])${NUMBER}`, 'gi'))].map((m) => ({ raw: m[1], unit: m[2], at: m.index }));
const NOT_EATEN = /\b(goals?|targets?|remaining|left|recommended|rda|burn(?:ed|t)?|exercise|over|under)\b/i;
const TOTAL = /^\W*(?:daily |day |grand |your daily |your |meal |sub-?)?totals?\b/i;

/** Which character of a line each cell starts at, so a name in the text can be placed on the page. */
function placed(l: Line): { s: string; mid: (at: number, end: number) => number } {
  let s = ''; const spans: { from: number; to: number; c: Cell }[] = [];
  for (const c of l) { const t = c.s.replace(/\s+/g, ' ').trim(); if (!t) continue; if (s) s += ' '; spans.push({ from: s.length, to: s.length + t.length, c }); s += t; }
  const x = (at: number) => { const p = spans.find((q) => at <= q.to) ?? spans[spans.length - 1]; return p.c.x + ((p.c.end - p.c.x) * Math.max(0, at - p.from)) / Math.max(1, p.to - p.from); };
  return { s, mid: (at, end) => (x(at) + x(end)) / 2 };
}

/** Tables: a row of names, with the day's total under it. */
function fromTable(lines: Line[]): Food {
  let best: Food = {}, most = -1;
  for (let i = 0; i < lines.length; i++) {
    const head = placed(lines[i]), names = labels(head.s);
    if (names.length < 2 || numbers(head.s.replace(/\b(?:omega[ -]?3|b-?\d+)\b/gi, '')).length) continue;
    const next = lines.findIndex((l, j) => j > i && labels(textOf(l)).length >= 2);
    const under = lines.slice(i + 1, next < 0 ? undefined : next), withTotal = under.filter((l) => TOTAL.test(textOf(l)) && !NOT_EATEN.test(textOf(l)));
    const rows = withTotal.length ? withTotal : under.filter((l) => numbers(textOf(l)).length >= 2).length === 1 || numbers(textOf(under[0] ?? [])).length === names.length && under.filter((l) => numbers(textOf(l)).length === names.length).length === 1 ? under.filter((l) => numbers(textOf(l)).length >= 2).slice(0, 1) : [];
    for (const row of rows) {
      const r = placed(row), found = numbers(r.s), out: Food = {};
      const units = names.map((a, k) => head.s.slice(a.end, names[k + 1]?.at).match(new RegExp(`\\(?(?<![a-z])(${UNITS})(?![a-z])`, 'i'))?.[1]);
      const put = (k: number, f: (typeof found)[number]) => { const v = inUnit(names[k].n, f.raw, f.unit ?? units[k]); if (v !== null) out[names[k].n.id] ??= v; };
      if (found.length === names.length) found.forEach((f, k) => put(k, f));
      else for (const f of found) {
        const x = r.mid(f.at, f.at + f.raw.length), gap = names.map((a) => Math.abs(head.mid(a.at, a.end) - x));
        const k = gap.indexOf(Math.min(...gap));
        if (gap[k] < 40) put(k, f);
      }
      const size = out.kcal ?? Object.values(out).reduce((a, b) => a + b, 0);
      if (Object.keys(out).length >= 2 && size > most) { best = out; most = size; }
    }
  }
  return best;
}
/** Lists: a name with its amount after it. A total beats the foods it is made of, and so does the largest amount. */
function fromList(lines: Line[]): Food {
  const out: Food = {}, sure = new Set<string>();
  for (const l of lines) {
    const s = textOf(l), names = labels(s);
    names.forEach((a, k) => {
      const rest = s.slice(a.end, names[k + 1]?.at), before = s.slice(k ? names[k - 1].end : 0, a.at);
      if (NOT_EATEN.test(before)) return;
      const m = rest.match(new RegExp(`^[^\\da-z]*(?:(?:\\(|in )?(${UNITS})(?![a-z])\\)?)?(?:[^\\da-z]|total|eaten|consumed|intake)*${NUMBER}`, 'i'));
      const v = m && inUnit(a.n, m[2], m[3] ?? m[1]);
      if (v === null || v === undefined || typeof v !== 'number') return;
      const total = /total|daily|day/i.test(before) || /^\W*total/i.test(s);
      if (sure.has(a.n.id) && !total) return;
      if (total && !sure.has(a.n.id)) { out[a.n.id] = v; sure.add(a.n.id); } else out[a.n.id] = Math.max(out[a.n.id] ?? 0, v);
    });
  }
  return out;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** The day a PDF is about, when it names exactly one. 3/4/2027 is read the Indian way, as 3 April. */
export function dateIn(text: string): string | null {
  const found = new Set<string>(), mon = `(${MONTHS.join('|')})[a-z]*\\.?`;
  const add = (y: string, m: number, d: string) => {
    const s = `${y}-${String(m).padStart(2, '0')}-${d.padStart(2, '0')}`, t = Date.parse(s + 'T00:00:00Z');
    if (Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s) found.add(s);
  };
  for (const m of text.matchAll(/\b(20\d\d)-(\d\d)-(\d\d)\b/g)) add(m[1], Number(m[2]), m[3]);
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[ -]${mon},?[ -](20\\d\\d)\\b`, 'gi'))) add(m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, m[1]);
  for (const m of text.matchAll(new RegExp(`\\b${mon} (\\d{1,2})(?:st|nd|rd|th)?,? (20\\d\\d)\\b`, 'gi'))) add(m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, m[2]);
  for (const m of text.matchAll(/\b(\d{1,2})[/.](\d{1,2})[/.](20\d\d)\b/g)) Number(m[2]) > 12 ? add(m[3], Number(m[1]), m[2]) : add(m[3], Number(m[2]), m[1]);
  return found.size === 1 ? [...found][0] : null;
}

/** The day's numbers in a PDF. Whatever is not found is left out, and the person checks the rest before it is saved. */
export function readFood(lines: Line[]): { food: Food; date: string | null } {
  return { food: { ...fromList(lines), ...fromTable(lines) }, date: dateIn(lines.map(textOf).join('\n')) };
}
