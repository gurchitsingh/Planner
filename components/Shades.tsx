import { SHADES } from '../lib/activity.ts';

/** What each shade on the activity map means, strongest first. The shade of the day shown above is marked. */
export default function Shades({ level }: { level?: number }) {
  return <ul className="shades">{SHADES.map((name, l) => <li key={l} data-now={l === level}><i data-level={l} />{name}</li>).reverse()}</ul>;
}
