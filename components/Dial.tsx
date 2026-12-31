'use client';
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { DIAL, dialMinutes } from '../lib/focus.ts';
import { Ring, hours } from './ui.tsx';

/** A ring you drag, or tap anywhere on, to choose the minutes. One full turn is 3 hours. */
export default function Dial({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const last = useRef<number | null>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2;
    if (last.current === null && Math.hypot(dx, dy) < b.width * 0.3) return; // the middle only shows the number
    const n = dialMinutes(dx, dy, last.current);
    last.current = n;
    if (n !== value) onChange(n);
  };
  const key = (e: KeyboardEvent) => {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 6, PageDown: -6 }[e.key];
    const n = e.key === 'Home' ? DIAL.min : e.key === 'End' ? DIAL.max : by ? value + by * DIAL.step : null;
    if (n === null) return;
    e.preventDefault();
    onChange(Math.min(DIAL.max, Math.max(DIAL.min, n)));
  };
  return (
    <div className="dial" role="slider" tabIndex={0} aria-label="Study time" aria-valuemin={DIAL.min} aria-valuemax={DIAL.max} aria-valuenow={value} aria-valuetext={hours(value / 60)}
      onKeyDown={key} onPointerDown={(e) => { last.current = null; e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={(e) => { if (last.current !== null) move(e); }} onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }}>
      <Ring value={(value / DIAL.max) * 100}><strong className="clock">{value}</strong><span>minutes</span></Ring>
      <i className="knob" style={{ transform: `rotate(${value * (360 / DIAL.max)}deg)` }} />
    </div>
  );
}
