import type { CSSProperties } from 'react';

// Height lines of a mountain, seen from above. They sit still behind the glass panels.
const TAU = Math.PI * 2;
function ring(cx: number, cy: number, r: number, k: number) {
  const p = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * TAU;
    const w = r * (1 + 0.16 * Math.sin(2 * a + 0.6 + k * 0.05) + 0.09 * Math.sin(3 * a - 1.2 + k * 0.09) + 0.05 * Math.sin(5 * a + k * 0.16));
    return [cx + w * Math.cos(a), cy + w * 1.15 * Math.sin(a)];
  });
  const mid = (a: number[], b: number[]) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  return `M${mid(p[47], p[0])}` + p.map((q, i) => `Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${mid(q, p[(i + 1) % 48])}`).join('') + 'Z';
}
const LINES = Array.from({ length: 26 }, (_, k) => ring(300, 560, 14 + k * 27, k));

/** Where the light stands and its colour, by hour: rose at dawn, amber in the morning, blue by day, coral at dusk, indigo at night. */
const LIGHT: [number, string, string, string][] = [[4, '60%', '4%', '#26316e'], [7, '14%', '30%', '#74495c'], [11, '24%', '10%', '#8c6230'], [17, '78%', '2%', '#2c5f94'], [20, '92%', '22%', '#97482f'], [24, '60%', '4%', '#2c3880']];

export default function Backdrop({ hour }: { hour: number }) {
  const [, x, y, c] = LIGHT.find(([until]) => hour < until) ?? LIGHT[LIGHT.length - 1];
  return (
    <div className="ambient" style={{ '--lx': x, '--ly': y, '--lc': c } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        {LINES.map((d, k) => <path key={k} d={d} fill="none" stroke="#fff" strokeWidth={k % 5 ? 0.6 : 1.2} opacity={0.13 - k * 0.003} />)}
      </svg>
    </div>
  );
}
