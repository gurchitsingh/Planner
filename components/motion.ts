'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Which way something just moved: 1 forward, -1 back, 0 at the start. */
export function useWay(place: number): number {
  const at = useRef({ place, way: 0 });
  if (at.current.place !== place) at.current = { place, way: Math.sign(place - at.current.place) };
  return at.current.way;
}

/** Glides from the number shown now to a new one. When `turn` changes, the number first runs back, like a needle being reset, then climbs to its place. */
export function useSweep(to: number, turn = ''): number {
  const [now, setNow] = useState(0);
  const shown = useRef(0), last = useRef(turn);
  useEffect(() => {
    const from = shown.current, reset = last.current !== turn, low = reset ? Math.max(0, Math.min(from, to) - 24) : from;
    last.current = turn;
    const back = reset ? 280 : 0, up = 800;
    let id = 0, began = 0;
    const step = (t: number) => {
      began ||= t;
      const ms = still() ? back + up : t - began;
      if (ms < back) { const x = ms / back; shown.current = from + (low - from) * x * x * (3 - 2 * x); }
      else { const x = Math.min(1, (ms - back) / up); shown.current = low + (to - low) * (1 - (1 - x) ** 3); }
      setNow(shown.current);
      if (ms < back + up) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [to, turn]);
  return now;
}

/** Tells the CSS where the pressed button in a row is, so one line or pill can slide between them. */
export function useSlider<T extends HTMLElement>(chosen: string) {
  const row = useRef<T>(null);
  useLayoutEffect(() => {
    const el = row.current!;
    const place = () => {
      const b = el.querySelector<HTMLElement>('[aria-pressed=true]');
      if (!b) return;
      el.style.setProperty('--x', `${b.offsetLeft}px`);
      el.style.setProperty('--w', `${b.offsetWidth}px`);
    };
    place();
    const id = requestAnimationFrame(() => { el.dataset.ready = 'true'; }); // the first placing does not slide
    const watch = new ResizeObserver(place);
    watch.observe(el);
    for (const b of el.children) watch.observe(b);
    return () => { cancelAnimationFrame(id); watch.disconnect(); };
  }, [chosen]);
  return row;
}

/** Leaves a picture of the old page on screen that slides away while the new one slides in. */
export function slideAway(el: Element | null, way: number) {
  if (!el || !way || still() || !el.animate) return;
  const r = el.getBoundingClientRect(), ghost = el.cloneNode(true) as HTMLElement;
  ghost.classList.add('ghost');
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
  const pane = document.createElement('div'); // holds the picture inside the screen, so it cannot widen the page
  pane.className = 'pane';
  pane.append(ghost);
  el.closest('main')!.parentElement!.append(pane);
  const gone = ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-way * 96}px)` }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
  gone.onfinish = gone.oncancel = () => pane.remove();
}
