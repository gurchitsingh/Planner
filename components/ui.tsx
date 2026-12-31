'use client';
import { useEffect, useId, useRef, useState, type ChangeEvent, type CSSProperties, type ReactNode } from 'react';
import Horizon from './Horizon.tsx';
import { useSlider, useSweep, useWay } from './motion.ts';
import { tint } from '../lib/colour.ts';
import { addDays, fmt } from '../lib/dates.ts';
import { caretAfter, commas } from '../lib/commas.ts';
import type { Op } from '../lib/ops.ts';
import type { Doc } from '../lib/plan.ts';

export type Change = (ops: Op[]) => void;
export type ViewProps = { doc: Doc; today: string; change: Change };
export const newId = () => Math.random().toString(36).slice(2, 10);
export const num = (n: number, d = 1) => Number(n.toFixed(d)).toLocaleString('en-IN');
export const ten = (score: number | null) => (score === null ? '–' : (score / 10).toFixed(1));

/** Adds commas to a number box on every key, and keeps the cursor where it was. */
export const typed = (e: ChangeEvent<HTMLInputElement>) => {
  const box = e.target, next = commas(box.value), at = caretAfter(box.value, box.selectionStart ?? box.value.length, next);
  if (next !== box.value) { box.value = next; box.setSelectionRange(at, at); }
  return next;
};
const shownAs = (n: number | undefined) => (n === undefined ? '' : commas(String(n)));

/** A number box that saves when you leave it, so half-typed numbers are never scored. */
export function NumberBox({ value, onSave, label, empty = false }: { value: number | undefined; onSave: (n: number | null) => void; label: string; empty?: boolean }) {
  const [text, setText] = useState(shownAs(value));
  useEffect(() => setText(shownAs(value)), [value]);
  const save = () => {
    const n = Number(text.replace(/,/g, ''));
    if (text.trim() === '' && empty) { if (value !== undefined) onSave(null); }
    else if (text.trim() === '' || !Number.isFinite(n) || n < 0) setText(shownAs(value));
    else if (n !== value) onSave(n);
  };
  return <input className="num" inputMode="decimal" enterKeyHint="done" aria-label={label} value={text}
    style={text.length > 5 ? { width: text.length * 10 + 28 } : undefined} onChange={(e) => setText(typed(e))} onFocus={(e) => e.target.select()} onBlur={save}
    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />;
}
export const Back = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="back" aria-label="Back" onClick={onClick}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg></button>
);
/** The top of every form: a way back without saving, and what the form is for. */
export const FormTop = ({ title, onBack }: { title: string; onBack: () => void }) => <div className="form-top"><Back onClick={onBack} /><h2>{title}</h2></div>;
/** Removes something. Always red, so it is never mistaken for a normal button. */
export const Remove = ({ what, big = false, onClick }: { what: string; big?: boolean; onClick: () => void }) => (
  <button type="button" className={big ? 'remove big' : 'remove'} aria-label={`Remove ${what}`} onClick={onClick}>{big ? 'Remove this' : 'Remove'}</button>
);
/** Past 100 a second lap, in red, lies over the first. */
export function Ring({ value, small = false, children }: { value: number; small?: boolean; children: ReactNode }) {
  const dash = { pathLength: 100, strokeDasharray: `${Math.min(100, Math.max(0, value))} 100` };
  const c = { cx: 110, cy: 110, r: 94 };
  return (
    <div className={small ? 'ring small' : 'ring'}>
      <svg viewBox="0 0 220 220" aria-hidden="true">
        <defs><linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop className="tone" offset="0" /><stop className="tone deep" offset="1" /></linearGradient></defs>
        {!small && <circle className="notch" {...c} r="76" pathLength="120" />}
        <circle className="rail" {...c} />
        {value > 0 && <circle className="fill" {...c} {...dash} transform="rotate(-90 110 110)" />}
        {value > 100 && <circle className="fill over" {...c} pathLength={100} strokeDasharray={`${Math.min(100, value - 100)} 100`} transform="rotate(-90 110 110)" />}
      </svg>
      <p aria-live="polite">{children}</p>
    </div>
  );
}
/** A number that counts to its new value. */
export function Count({ to, places = 0, turn }: { to: number; places?: number; turn?: string }) {
  const now = useSweep(to, turn);
  return <><span aria-hidden="true">{now.toFixed(places)}</span><b className="unseen">{to.toFixed(places)}</b></>;
}
/** The top of a screen, edge to edge, with the score as the largest thing on it. The dial and the number move as one. Pass `turn` to reset the needle when what it measures changes. */
export function Hero({ value, mark, unit, top, turn, children }: { value: number; mark: string | number; unit: string; top: ReactNode; turn?: string; children: ReactNode }) {
  const now = useSweep(value, turn), tenths = String(mark).includes('.');
  return (
    <section className="hero">
      {top}
      <div className="dialed"><Horizon value={now} /><div className="reading">
      <p className="mark"><strong aria-hidden="true" data-to={mark}>{!Number.isFinite(Number(mark)) || now === value ? mark : tenths ? (now / 10).toFixed(1) : Math.round(now)}</strong><b className="unseen">{mark}</b><span className="unseen">{unit}</span></p>
      {children}
      </div></div>
    </section>
  );
}
/** One column on a phone, side by side on an iPad. */
export const Cols = ({ near = false, even = false, way, children }: { near?: boolean; /** Cards beside each other end at the same height. */ even?: boolean; way?: number; children: ReactNode[] }) => (
  <div className={`cols${near ? ' near' : ''}${even ? ' even' : ''}`} style={way === undefined ? undefined : { '--way': way } as CSSProperties}>{children.filter(Boolean).map((c, i) => <div className="col" key={i}>{c}</div>)}</div>
);
export function Meter({ part }: { part: number }) {
  return <span className="meter" aria-hidden="true"><i style={{ width: `${Math.round(part * 100)}%` }} /></span>;
}

/** A section that opens and closes when its title is tapped. Pass `shown` and `onShown` to control it from outside. */
export function Fold({ title, meta, open: first = false, shown, onShown, lift = false, colour, className = '', children }: { colour?: string; lift?: boolean; title: string; meta?: ReactNode; open?: boolean; shown?: boolean; onShown?: (open: boolean) => void; className?: string; children: ReactNode }) {
  const [own, setOwn] = useState(first);
  const open = shown ?? own, id = useId();
  return (
    <section className={`glass fold ${lift ? 'lift ' : ''}${className}`} data-open={open} data-colour={!!colour} style={colour ? tint(colour) : undefined}>
      <h2><button aria-expanded={open} aria-controls={id} onClick={() => (onShown ?? setOwn)(!open)}>
        <b>{title}</b><span>{meta}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button></h2>
      <div className="slide" id={id} inert={!open}><div><div className="inside">{children}</div></div></div>
    </section>
  );
}
/** Text that slides in from the side it was turned from. */
export const Turning = ({ id, way, children }: { id: string; way: number; children: ReactNode }) => (
  <span aria-live="polite"><span key={id} className="turning" style={{ '--way': way } as CSSProperties}>{children}</span></span>
);
/** One choice out of a few, with a pill or a line that slides to it. */
export function Pick<T extends string>({ className, label, options, value, onPick }: { className: string; label: string; options: readonly (readonly [T, string])[]; value: T; onPick: (v: T) => void }) {
  const row = useSlider<HTMLDivElement>(value);
  return <div className={className} ref={row} role="group" aria-label={label}>{options.map(([id, name]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onPick(id)}>{name}</button>)}</div>;
}
/** Steps one day at a time. */
export function DayBar({ date, today, setDate, max }: { date: string; today: string; setDate: (d: string) => void; max?: string }) {
  const way = useWay(Date.parse(date));
  return (
    <div className="daybar">
      <button aria-label="Day before" onClick={() => setDate(addDays(date, -1))}>‹</button>
      <Turning id={date} way={way}>{fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })}</Turning>
      <button aria-label="Day after" disabled={!!max && date >= max} onClick={() => setDate(addDays(date, 1))}>›</button>
      {date !== today && <button className="link" onClick={() => setDate(today)}>Back to today</button>}
    </div>
  );
}
/** A writing box that saves itself: a second after you stop, when you leave it, and when the screen closes. */
export function Write({ label, value, placeholder, onSave }: { label: string; value: string; placeholder: string; onSave: (v: string | null) => void }) {
  const [text, setText] = useState(value);
  const last = useRef({ text, value, onSave });
  last.current = { text, value, onSave };
  const save = () => { const n = last.current; if (n.text.trim() !== n.value) n.onSave(n.text.trim() || null); };
  useEffect(() => { const id = setTimeout(save, 1000); return () => clearTimeout(id); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const hide = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', hide, true);
    return () => { document.removeEventListener('visibilitychange', hide, true); save(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const e = box.current!; e.style.height = 'auto'; e.style.height = `${e.scrollHeight + 2}px`; }, [text]); // grows with the text
  return <textarea ref={box} aria-label={label} placeholder={placeholder} maxLength={6000} value={text} onChange={(e) => setText(e.target.value)} onBlur={save} />;
}
export const hours = (h: number) => {
  const m = Math.round(h * 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
};
