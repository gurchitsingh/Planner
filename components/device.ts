'use client';
import { useEffect, useState } from 'react';

// Music stays on this phone (IndexedDB), so it works offline and is never uploaded.
const db = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('planner-music', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
type Track = { name: string; type: string; data: ArrayBuffer };
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction('files', mode), r = f(t.objectStore('files'));
    t.oncomplete = () => { d.close(); ok(r.result); };
    t.onerror = t.onabort = () => { d.close(); no(t.error); };
  });
}
export const getTrack = (id: string) => run<Track | undefined>('readonly', (s) => s.get(id));
export async function saveTrack(id: string, file: File) {
  const data = await file.arrayBuffer();
  await run('readwrite', (s) => s.put({ name: file.name, type: file.type, data }, id));
  navigator.storage?.persist?.().catch(() => {});
}
export const clearTracks = () => run('readwrite', (s) => s.clear()).catch(() => {});

let ctx: AudioContext | null = null;
/** Call from a tap, so the phone lets the bell ring later. */
export function readyBell() {
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch { /* no sound on this device */ }
}
export function ringBell() {
  if (!ctx) return;
  for (const [f, v] of [[528, 0.5], [1056, 0.2], [1590, 0.1]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.frequency.value = f;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + 4);
  }
}

/** Keeps the screen on while a timer or paath is open. */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let lock: WakeLockSentinel | null = null, gone = false;
    const ask = async () => {
      if (document.visibilityState !== 'visible') return;
      try { lock = await navigator.wakeLock.request('screen'); if (gone) void lock.release(); } catch { /* the phone decides */ }
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => { gone = true; void lock?.release(); document.removeEventListener('visibilitychange', ask); };
  }, [on]);
}
/** Current time, refreshed twice a second while on. Timers use the clock, so a locked phone never slows them. */
export function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [on]);
  return now;
}
export const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export function useSaved<T>(key: string, first: T) {
  const [v, setV] = useState<T>(() => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? first; } catch { return first; } });
  const set = (x: T) => { setV(x); try { if (x === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(x)); } catch { /* storage full or blocked */ } };
  return [v, set] as const;
}

const WIDE = '(min-width: 744px)'; // the same width as in globals.css
/** True on an iPad, where screens have two columns. Follows the iPad when it is turned or shares the screen. */
export function useWide(): boolean {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && matchMedia(WIDE).matches);
  useEffect(() => {
    const m = matchMedia(WIDE), look = () => setWide(m.matches);
    look();
    m.addEventListener('change', look);
    return () => m.removeEventListener('change', look);
  }, []);
  return wide;
}
