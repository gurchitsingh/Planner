'use client';
import { useState } from 'react';
import { TINTS, tint } from '../lib/colour.ts';
import { fmt, periodOf, rangeOf, shortDate, type Period } from '../lib/dates.ts';
import { screenCost } from '../lib/extras.ts';
import { diaryNotes, wentWell, type Note } from '../lib/highlights.ts';
import { baseScore, periodScore } from '../lib/plan.ts';
import { reviewPeriod, type Habit } from '../lib/review.ts';
import { piecesBetween } from '../lib/content.ts';
import { Pieces } from './Content.tsx';
import { PARTS } from './Diary.tsx';
import { Back, Cols, Hero, Meter, Write, hours, num, ten, type ViewProps } from './ui.tsx';

const pct = (n: number) => `${Math.round(n * 100)}%`;
const FIRST = 7;

/** Diary entries, word for word. A long month starts with the newest few. */
function Notes({ name, list, colour }: { name: string; list: Note[]; colour: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(-FIRST);
  return (
    <div className="noted" style={tint(colour)}>
      <h3>{name}</h3>
      <ul>{shown.map((n) => <li key={n.date}><b>{fmt(n.date, { weekday: 'short', day: 'numeric', month: 'short' })}</b><p>{n.text}</p></li>)}</ul>
      {list.length > FIRST && <button className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${list.length}`}</button>}
    </div>
  );
}

/** The Sunday review of a week, or the review of a month. */
export default function Review({ doc, today, change, p, onClose }: ViewProps & { p: Period; onClose: () => void }) {
  const r = reviewPeriod(doc, p, today);
  const month = p.type === 'month', span = month ? 'month' : 'week';
  const saved = doc.reviews?.[p.key] ?? {};
  const save = (id: 'good' | 'fix') => (v: string | null) => change([{ p: ['reviews', p.key, id], v }]);
  const good = r ? wentWell(doc, p, today, r) : [];
  const notes = PARTS.map(([id, name, , colour]) => ({ id, name: name.replace(' today', ''), colour, list: diaryNotes(doc, p, id) })).filter((n) => n.list.length);
  const made = piecesBetween(doc, p.from, p.to);
  const days = rangeOf(p.from, p.to), seen = days.filter((d) => doc.days[d]?.screen !== undefined);
  const screen = seen.reduce((n, d) => n + doc.days[d].screen!, 0) / (seen.length || 1);
  const lost = seen.reduce((n, d) => n + screenCost(doc, d, baseScore(doc, d)), 0);
  const pages = days.reduce((n, d) => n + Object.values(doc.days[d]?.read ?? {}).reduce((a, b) => a + b, 0), 0);
  const share = (h: Habit) => `${h.name}, ${pct(h.share)} done`;
  const weeks = month ? [...new Set(days.map((d) => periodOf('week', d).key))].map((k) => periodOf('week', k.slice(1))).map((w) => ({ w, score: periodScore(doc, w, today).average })).filter((x) => x.score !== null) : [];
  const title = month ? `${fmt(p.from, { month: 'long' })} review` : 'Sunday review';
  return (
    <div className="stage wide review" role="dialog" aria-modal="true" aria-label={title}>
      <div className="stage-top"><Back onClick={onClose} /></div>
      {!r ? <p>No finished days to review in this {span} yet.</p> : <>
        <Hero value={r.average} mark={ten(r.average)} unit="out of 10" top={null}><h1>{title}</h1>
          <p>{shortDate(p.from)} to {shortDate(p.to)}</p></Hero>
        <Cols><>
          <section className="glass lift"><h2>What went well</h2>
            {good.length ? <ul className="points">{good.map((g) => <li key={g}>{g}</li>)}</ul> : <p>Nothing logged yet that stands out.</p>}
            <h3>In my own words</h3>
            <Write key={p.key} label="What went well, in my own words" placeholder={`The best thing that happened this ${span}`} value={saved.good ?? ''} onSave={save('good')} />
          </section>
          <section className="glass"><h2>From your diary</h2>
            {notes.length ? notes.map(({ id, ...n }) => <Notes key={id} {...n} />) : <p>No diary entries this {span}.</p>}
          </section>
          <section className="glass"><h2>Content</h2>
            {made.length ? <Pieces list={made} /> : <p>Nothing published this {span}.</p>}
          </section>
        </><>
          {weeks.length > 0 && <section className="glass"><h2>Week by week</h2>
            <ul className="weekly">{weeks.map(({ w, score }) => <li key={w.key}><span>{w.label}</span><b>{ten(score)}</b><Meter part={score! / 100} /></li>)}</ul></section>}
          <section className="glass"><h2>What slipped</h2>
            {r.worse.length ? <ul className="points">{r.worse.map((h) => <li key={h.id}>{h.name} went down, from {pct(h.before!)} to {pct(h.share)}.</li>)}</ul>
              : <p>{r.before === null ? 'Nothing to compare with yet.' : `No habit dropped much compared with ${month ? 'the month before' : 'your earlier weeks'}.`}</p>}
          </section>
          <section className="glass"><h2>What to avoid</h2>
            {r.avoid.length ? <><ul className="points">{r.avoid.map((a) => <li key={a}>{a}</li>)}</ul><p>These happen together, but one may not cause the other.</p></>
              : <p>No clear pattern yet.</p>}
          </section>
          <section className="glass"><h2>What to fix</h2>
            {r.fix.length ? <ol className="points">{r.fix.map((h) => <li key={h.id}><h3>{share(h)}</h3><p>It cost you {h.lostPerDay.toFixed(1)} points a day. If every {span} looks like this one, {h.future}</p></li>)}</ol>
              : <p>Nothing fell below 80% this {span}.</p>}
          </section>
          <section className="glass"><h2>Screen time and reading</h2>
            <p>{seen.length ? `Screen time averaged ${hours(screen)} over ${seen.length} ${seen.length === 1 ? 'day' : 'days'} and took off ${num(lost)} points in all.` : `No screen time entered this ${span}.`}</p>
            <p>{pages ? `You read ${num(pages)} pages.` : 'No pages read.'}</p>
          </section>
          <section className="glass"><h2>My one fix for next {span}</h2>
            <Write key={p.key} label={`My one fix for next ${span}`} placeholder="Phone outside the bedroom by 9 pm" value={saved.fix ?? ''} onSave={save('fix')} />
          </section>
        </></Cols>
      </>}
    </div>
  );
}
