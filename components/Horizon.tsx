import { useWide } from './device.ts';

/** The score as 100 equal dashes, one a point. On an iPhone the arc runs off both screen edges. On an iPad all of the half circle fits, so the dashes fill it end to end. */
const X = 195, Y = 330, R = 250;
const dashes = (reach: number) => Array.from({ length: 100 }, (_, i) => {
  const a = ((i + 0.5 - 50) / 50) * reach;
  const at = (r: number) => [(X + r * Math.sin(a)).toFixed(1), (Y - r * Math.cos(a)).toFixed(1)];
  const [x1, y1] = at(R), [x2, y2] = at(R + 18);
  return { x1, y1, x2, y2 };
});
const PART = dashes(0.875), FULL = dashes(Math.PI / 2);
export default function Horizon({ value }: { value: number }) {
  const v = Math.min(100, Math.max(0, value)), lit = Math.round(v), wide = useWide();
  return (
    <svg className="arc" viewBox={wide ? '-80 40 550 296' : '0 0 390 200'} aria-hidden="true">
      <defs>
        <radialGradient id="air" gradientUnits="userSpaceOnUse" cx={X} cy={Y} r="360"><stop offset=".69" className="tone" stopOpacity="0" /><stop offset=".7" className="tone" stopOpacity=".34" /><stop offset=".8" className="tone" stopOpacity=".1" /><stop offset="1" className="tone" stopOpacity="0" /></radialGradient>
        <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#08090a" stopOpacity=".66" /><stop offset=".72" stopColor="#08090a" stopOpacity="0" /></linearGradient>
        <linearGradient id="low" gradientUnits="userSpaceOnUse" x1="0" y1="230" x2="0" y2="330"><stop stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id="fade" maskUnits="userSpaceOnUse" x="-170" y="-30" width="730" height="360"><rect x="-170" y="-30" width="730" height="360" fill="url(#low)" /></mask>
      </defs>
      <rect x="-170" y="-30" width="730" height="360" fill="url(#air)" mask="url(#fade)" style={{ opacity: 0.3 + v * 0.007 }} />
      <path d={`M${X - R} ${Y}A${R} ${R} 0 0 1 ${X + R} ${Y}Z`} fill="url(#ground)" />
      {(wide ? FULL : PART).map((d, i) => <line key={i} className="dash" data-on={i < lit} {...d} />)}
    </svg>
  );
}
