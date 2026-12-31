'use client';
import { TINTS } from '../lib/colour.ts';
import { periodOf, shiftPeriod, type Period, type PeriodType } from '../lib/dates.ts';
import { pastReviews, type PastReview } from '../lib/highlights.ts';
import { settingsFor, type Doc } from '../lib/plan.ts';
import { Fold, Meter, ten, type ViewProps } from './ui.tsx';

function since(doc: Doc, type: PeriodType, today: string): Period[] {
  const out: Period[] = [];
  for (let p = periodOf(type, settingsFor(doc, today).startDate); p.to < today; p = shiftPeriod(p, 1)) out.push(p);
  return out;
}
function Shelf({ title, none, list, doc, colour, onReview }: { title: string; none: string; list: PastReview[]; doc: Doc; colour: string; onReview: (p: Period) => void }) {
  return (
    <Fold title={title} colour={colour} open meta={list.length ? String(list.length) : 'None yet'}>
      {!list.length ? <p>{none}</p> : <ul className="rows shelf">{list.map(({ p, score, change }) => {
        const note = doc.reviews?.[p.key]?.good, move = change === null ? 0 : Math.round(change) / 10;
        return <li key={p.key}><button onClick={() => onReview(p)}>
          <b>{p.label}</b><strong>{ten(score)}</strong>
          <span>{note ?? (change === null ? 'Your first one' : move ? `${move > 0 ? 'Up' : 'Down'} ${Math.abs(move).toFixed(1)}` : 'Same as before')}</span>
          <Meter part={score / 100} /></button></li>;
      })}</ul>}
    </Fold>
  );
}

/** Every finished Sunday and month, newest first. Each opens its full review. */
export default function Past({ doc, today, onReview }: Pick<ViewProps, 'doc' | 'today'> & { onReview: (p: Period) => void }) {
  return <>
    <Shelf title="Months" none="Your first month lands here." list={pastReviews(doc, since(doc, 'month', today), today)} colour={TINTS.free} {...{ doc, onReview }} />
    <Shelf title="Sundays" none="Your first Sunday lands here." list={pastReviews(doc, since(doc, 'week', today), today)} colour={TINTS.morning} {...{ doc, onReview }} />
  </>;
}
