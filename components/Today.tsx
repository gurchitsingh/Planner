'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { dayStreak } from '../lib/activity.ts';
import { fmt, periodOf, shiftPeriod, weekday, type Period } from '../lib/dates.ts';
import { reportsDue } from '../lib/ideal.ts';
import { spanName } from './Ideal.tsx';
import { monthReviewDue } from '../lib/highlights.ts';
import { PAATH_PARTS, dayScore, periodScore, planFor, settingsFor, taskFraction, type Task } from '../lib/plan.ts';
import { TINTS, partOfDay, tint, type Part } from '../lib/colour.ts';
import { WATER_GOAL_ML, waterTotal, readingBonus } from '../lib/extras.ts';
import { SPLITS, monthUpdate, splitFor } from '../lib/gym.ts';
import Content from './Content.tsx';
import { ReadingRow, ScreenRow, WaterRow } from './Extras.tsx';
import { ComingUp } from './Calendar.tsx';
import { lastSession, type FocusRun } from './Focus.tsx';
import { useWay } from './motion.ts';
import { useWide } from './device.ts';
import { Cols, Count, DayBar, Fold, Hero, Meter, NumberBox, Write, hours, num, ten, typed, type ViewProps } from './ui.tsx';
import WeekMap from './WeekMap.tsx';
import { Moves } from './Workouts.tsx';

export type Openers = { onFocus: (r: FocusRun) => void; onReview: (p: Period) => void; onCalendar: () => void; onFitness: () => void; onIdeal: (p: Period) => void };

const GROUPS = { morning: 'Morning', free: 'Free time', allday: 'All day', evening: 'Evening', night: 'Night' };

const STREAK_AT = 70;

function headline(score: number, locked: boolean, past: boolean) {
  if (locked) return 'Not here yet.';
  if (score >= 100) return 'Everything done.';
  if (score >= 80) return past ? 'Strong day.' : 'Strong day. Finish it.';
  if (score >= 50) return past ? 'More than half.' : 'Past halfway.';
  if (score > 0) return past ? 'A few done.' : 'Good start.';
  return past ? 'Nothing ticked.' : 'Ready when you are.';
}

function Row({ t, date, doc, change, locked, live, onFocus }: Pick<Openers, 'onFocus'> & { t: Task; date: string; locked: boolean; live: boolean } & Pick<ViewProps, 'doc' | 'change'>) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const log = doc.days[date] ?? {};
  const part = taskFraction(doc, date, t);
  const set = (v: unknown) => change([{ p: ['days', date, t.id], v }]);
  const value = Number(log[t.id as Exclude<typeof t.id, 'water'>]) || 0;
  const split = splitFor(doc, date), rest = t.kind === 'gym' && split === 'rest';
  const done = part >= 1;

  const tap = () => {
    if (t.kind === 'parts') {
      const all = PAATH_PARTS.every(([id]) => log.parts?.[id]);
      change(PAATH_PARTS.map(([id]) => ({ p: ['days', date, 'parts', id], v: all ? null : true })));
    } else if (t.kind === 'amount') set(done ? null : t.target);
    else if (t.kind === 'gym') set(log.gym ? null : 'done');
    else set(log[t.id as Exclude<typeof t.id, 'water'>] ? null : true);
  };
  const bump = (d: number) => { const n = Math.max(0, Number((value + d).toFixed(2))); set(n || null); };
  const answer = t.ask && log.answers?.[t.ask.id];
  const long = t.id === 'app'; // building and marketing notes get a full-width box
  const study = t.kind === 'amount' && t.group === 'free' && t.id !== 'calls';
  const counted = t.id === 'steps' || t.id === 'naam'; // typed in several times a day, and added up

  return (
    <li className={done ? 'row done' : 'row'}>
      <button className="tick" role="checkbox" aria-checked={done ? true : part > 0 ? 'mixed' : false} aria-label={t.name} disabled={locked || rest || t.id === 'diaryDone'} onClick={tap}>
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="13" />
          <circle className="part" cx="16" cy="16" r="13" pathLength="100" strokeDasharray="100 100" strokeDashoffset={100 - Math.min(Math.max(part, 0), 1) * 100} transform="rotate(-90 16 16)" />
          {done && <path d="M10 16.5l4.2 4.2L22.5 12" />}
        </svg>
      </button>
      <div className="what">
        <h3>{t.name}</h3>
        {t.id === 'diaryDone' && <p>Write in Library → Diary to complete.</p>}
        {t.ask && !locked && (long ? <label className="answer long">{t.ask.text}
          <Write key={t.ask.id} label={t.ask.text} placeholder="Write as much as you like" value={answer || ''} onSave={(v) => change([{ p: ['days', date, 'answers', t.ask!.id], v }])} /></label>
          : editing || !answer
          ? <input className="answer" autoFocus={editing} aria-label={t.ask.text} placeholder={t.ask.text} list={t.ask.id === 'cfa' ? 'topics' : undefined} defaultValue={answer || ''} maxLength={300} enterKeyHint="done"
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              onBlur={(e) => { setEditing(false); const v = e.target.value.trim(); if (v !== (answer || '')) change([{ p: ['days', date, 'answers', t.ask!.id], v: v || null }]); }} />
          : <button className="answer" aria-label={`${answer}. Change answer`} onClick={() => setEditing(true)}>{answer}</button>)}
        {t.kind === 'parts' && <button className="more" aria-expanded={open} onClick={() => setOpen(!open)}>Paath Nitnem<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></button>}
        {t.kind === 'parts' && open && (
          <ul className="parts">{PAATH_PARTS.map(([id, name]) => (
            <li key={id}><label><input type="checkbox" disabled={locked} checked={!!log.parts?.[id]}
              onChange={(e) => change([{ p: ['days', date, 'parts', id], v: e.target.checked || null }])} />
              <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" /><path d="M10 16.5l4.2 4.2L22.5 12" /></svg>{name}</label></li>
          ))}</ul>
        )}
        {t.kind === 'gym' && <p>{rest ? 'Rest day' : `${SPLITS[split].name} day: ${SPLITS[split].works.toLowerCase()}`}</p>}
        {t.kind === 'gym' && !rest && <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide exercises' : 'Show exercises'}</button>}
        {t.kind === 'gym' && open && <Moves doc={doc} split={split} />}
        {study && <p className="time"><b>{hours(value)}</b> of {hours(t.target!)} studied</p>}
        {live && t.group === 'free' && t.id !== 'calls' && <button className={study ? 'go first' : 'go'} onClick={() => onFocus({ task: t.id, name: t.name, hours: t.kind === 'amount', date, ...lastSession(), used: 0, startedAt: null })}>Focus timer</button>}
        {study && !locked && <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Enter time myself'}</button>}
        {counted && (
          <form className="count-in" onSubmit={(e) => { e.preventDefault(); const box = e.currentTarget.elements.namedItem('more') as HTMLInputElement; const n = Number(box.value.replace(/,/g, '')); if (n > 0) bump(n); box.value = ''; box.blur(); }}>
            <p className="time"><NumberBox label={`${t.name}, total today`} value={value} onSave={(n) => set(n || null)} /> of {num(t.target!)} {t.unit}</p>
            <input name="more" onChange={typed} inputMode="numeric" pattern="[0-9,]*" autoComplete="off" enterKeyHint="done" disabled={locked} aria-label={`Add ${t.unit}`} placeholder={t.id === 'steps' ? 'Steps walked' : 'Jap done'} />
            <button className="go" disabled={locked}>Add</button>
          </form>
        )}
        {t.kind === 'amount' && !counted && (!study || open) && (
          <div className="stepper">
            <span className="pill"><button aria-label={`Less ${t.name}`} disabled={locked || value <= 0} onClick={() => bump(-t.step!)}>−</button>
            {locked ? <span className="num">0</span> : <NumberBox label={`${t.name}, ${t.unit}`} value={value} onSave={(n) => set(n || null)} />}
            <button aria-label={`More ${t.name}`} disabled={locked} onClick={() => bump(t.step!)}>+</button></span>
            <span>of {num(t.target!)} {t.unit}</span>
          </div>
        )}
      </div>
      <p className="pts"><b>{num(part * t.points)}</b> of {t.points}</p>
    </li>
  );
}

type Group = Part;
const ORDER: Group[] = ['morning', 'free', 'allday', 'evening', 'night'];
/** Reading and screen time sit in Night, on top of the 100 points. */
const extrasLeft = (doc: ViewProps['doc'], date: string) => (readingBonus(doc, date) >= settingsFor(doc, date).readPoints ? 0 : 1) + (doc.days[date]?.screen === undefined ? 1 : 0);
const leftIn = (doc: ViewProps['doc'], date: string, tasks: Task[]) => tasks.filter((t) => taskFraction(doc, date, t) < 1 && !(t.kind === 'gym' && splitFor(doc, date) === 'rest')).length;

/** Opens the part of the day it is now. A part closes itself once everything in it is done, and the next one with something left opens. */
function Checklist({ doc, date, change, locked, live, hour, onFocus, way, coming, content, map }: Pick<ViewProps, 'doc' | 'change'> & Pick<Openers, 'onFocus'> & { date: string; locked: boolean; live: boolean; hour: number; way: number; coming: ReactNode; content: ReactNode; map: ReactNode }) {
  const { tasks } = planFor(doc, date);
  const left = Object.fromEntries(ORDER.map((g) => [g, leftIn(doc, date, tasks.filter((t) => t.group === g)) + Number(g === 'allday' && !tasks.some(t => t.id === 'water') && waterTotal(doc, date) < WATER_GOAL_ML) + (g === 'night' ? extrasLeft(doc, date) : 0)])) as Record<Group, number>;
  /** The part to open: now, else the next one with something left, else an earlier one that was missed. */
  const next = (from: Group) => [...ORDER.slice(ORDER.indexOf(from)), ...ORDER].find((g) => left[g]);
  const part = live ? partOfDay(hour) : 'morning';
  const [open, setOpen] = useState<Group[]>(() => { const g = next(part); return g ? [g] : []; });
  const before = useRef({ left, part });
  useEffect(() => {
    const was = before.current;
    before.current = { left, part };
    if (was.part !== part) { const g = next(part); setOpen(g ? [g] : []); return; }
    const finished = ORDER.filter((g) => was.left[g] && !left[g]);
    if (!finished.length) return;
    const id = setTimeout(() => {
      const g = next(finished[0]);
      setOpen((o) => { const rest = o.filter((x) => !finished.includes(x)); return rest.length || !g ? rest : [g]; });
    }, 1100); // long enough to see the last tick
    return () => clearTimeout(id);
  }, [part, ORDER.map((g) => left[g]).join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const wide = useWide();
  const listOf = (g: Group) => tasks.filter((t) => t.group === g);
  const all = (g: Group) => listOf(g).length + Number(g === 'allday' && !tasks.some(t => t.id === 'water')) + (g === 'night' ? 2 : 0);
  const count = (g: Group) => left[g] ? <>{live && g === part && <em>Now</em>}{all(g) - left[g]} of {all(g)}{!wide && ' done'}</> : <><svg className="ok" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>All done</>;
  const rows = (g: Group) => <ul className="rows">{listOf(g).map((t) => t.id === 'water' ? <WaterRow key={t.id} {...{ doc, date, change, locked }} points={t.points} /> : <Row key={t.id} {...{ t, date, doc, change, locked, live, onFocus }} />)}
    {g === 'allday' && !tasks.some(t => t.id === 'water') && <WaterRow {...{ doc, date, change, locked }} />}
    {g === 'night' && <><ReadingRow {...{ doc, date, change, locked }} /><ScreenRow {...{ doc, date, change, locked }} /></>}</ul>;
  const chosen = open[open.length - 1] ?? part, step = useWay(ORDER.indexOf(chosen));

  // On an iPad the five parts stay together in one row, in order, and the chosen one opens under them.
  if (wide) return <>
    <div className="parts-row" role="group" aria-label="Parts of the day">{ORDER.map((g) => (
      <button key={g} className="glass" style={tint(TINTS[g])} aria-pressed={g === chosen} onClick={() => setOpen([g])}>
        <b>{GROUPS[g]}</b><span>{count(g)}</span><Meter part={(all(g) - left[g]) / all(g)} /></button>))}</div>
    <Cols way={way}><><section key={chosen} className="glass lift chosen" style={{ ...tint(TINTS[chosen]), '--way': step } as CSSProperties}>
      <h2>{GROUPS[chosen]}</h2>{rows(chosen)}</section>{content}</>{coming && <>{coming}{map}</>}</Cols>
  </>;
  return <Cols way={way}><>{ORDER.map((g) => (
    <Fold key={g} colour={TINTS[g]} title={GROUPS[g]} className={left[g] ? '' : 'finished'} lift={live && open.includes(g) && !!left[g]} shown={open.includes(g)}
      onShown={(on) => setOpen((o) => (on ? [...o, g] : o.filter((x) => x !== g)))} meta={count(g)}>{rows(g)}</Fold>))}</>{coming && <>{coming}{content}{map}</>}</Cols>;
}

export default function Today({ doc, today, hour, change, ...openers }: ViewProps & Openers & { hour: number }) {
  const [date, setDate] = useState(today);
  useEffect(() => setDate(today), [today]);
  const way = useWay(Date.parse(date));
  const plan = planFor(doc, date);
  const score = dayScore(doc, date);
  const locked = date > today;
  const streak = dayStreak(doc, today, STREAK_AT).now;
  const average = periodScore(doc, periodOf('week', date), today).average;
  const fixes = (['week', 'month'] as const).map((t) => [t, doc.reviews?.[shiftPeriod(periodOf(t, date), -1).key]?.fix] as const);
  const month = monthReviewDue(today, (d) => periodOf('month', d));
  const update = monthUpdate(doc, today);
  const reports = date === today ? reportsDue(doc, today) : [];

  return (
    <>
      <Hero value={score} mark={Math.round(score)} unit="of 100" top={<DayBar {...{ date, today, setDate }} />}>
        <h1>{headline(score, locked, date < today)}</h1>
        {plan.exam && <p>{plan.mode}</p>}
        <dl className="stats"><div><dd><Count to={streak} /></dd><dt>{streak === 1 ? 'day' : 'days'} in a row at {STREAK_AT}+</dt></div><div><dd>{average === null ? '–' : <Count to={average} />}</dd><dt>week average</dt></div></dl>
      </Hero>

      {date === today && weekday(today) === 0 && <button className="main" onClick={() => openers.onReview(periodOf('week', today))}>Open your Sunday review</button>}
      {date === today && month && periodScore(doc, month, today).days > 0 && <button className="main" onClick={() => openers.onReview(month)}>Open your {fmt(month.from, { month: 'long' })} review</button>}
      {date === today && update.due && <button className="second" onClick={openers.onFitness}>Add your monthly fitness update</button>}
      {reports.length > 0 && <section className="glass"><h2>Against your ideal</h2>
        <ul className="rows shelf">{reports.map(({ p, score: s }) => <li key={p.key}><button onClick={() => openers.onIdeal(p)}><b>{spanName(p)}</b><strong>{ten(s)}</strong><Meter part={s / 100} /></button></li>)}</ul></section>}
      {fixes.map(([t, fix]) => fix && <p key={t} className="fix"><b>This {t}'s fix:</b> {fix}</p>)}

      <Checklist key={date} {...{ doc, date, change, locked, live: date === today, hour, way, onFocus: openers.onFocus }}
        content={date === today && <Content {...{ doc, today, change }} />} coming={date === today && <section className="glass"><h2>Coming up</h2><ComingUp {...{ doc, today, change }} onCalendar={openers.onCalendar} /></section>}
        map={date === today && <WeekMap doc={doc} today={today} />} />
      <datalist id="topics">{Object.values(doc.topics ?? {}).filter((t) => t.stage < 3).sort((a, b) => a.order - b.order).map((t) => <option key={t.name} value={t.name} />)}</datalist>
    </>
  );
}
