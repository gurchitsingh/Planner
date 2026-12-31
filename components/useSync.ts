'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { applyOps, type Op } from '../lib/ops.ts';
import type { Doc } from '../lib/plan.ts';

export type SyncState = 'loading' | 'saved' | 'waiting' | 'offline' | 'login';
const BASE = 'planner-base', QUEUE = 'planner-queue';
/** The free storage plan allows about 2,000 saves a month, so changes wait here a little and go together. Leaving the app sends them at once. */
const WAIT = 45_000;
const load = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };

/** Every change shows at once, is kept on the phone, and is sent in small batches. Nothing is lost offline. */
export function useSync(onLogin: () => void) {
  const base = useRef<Doc | null>(null);
  const sending = useRef<Op[]>([]);
  const queue = useRef<Op[]>([]);
  const tries = useRef(0), read = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [doc, setDoc] = useState<Doc | null>(null);
  const [state, setState] = useState<SyncState>('loading');

  const render = useCallback(() => {
    if (!base.current) return;
    const all = [...sending.current, ...queue.current];
    try {
      localStorage.setItem(BASE, JSON.stringify(base.current));
      localStorage.setItem(QUEUE, JSON.stringify(all));
    } catch { /* storage full or blocked: saving online still works */ }
    setDoc(all.length ? applyOps(base.current, all) : base.current);
  }, []);

  const sync = useCallback(async (keepalive = false) => {
    clearTimeout(timer.current);
    if (sending.current.length) return;
    sending.current = queue.current;
    queue.current = [];
    const ops = sending.current;
    const body = JSON.stringify({ ops });
    try {
      const r = ops.length
        ? await fetch('/api/state', { method: 'POST', keepalive: keepalive && body.length < 20_000, headers: { 'Content-Type': 'application/json' }, body })
        : await fetch('/api/state', { cache: 'no-store' });
      if (r.status === 401) { setState('login'); onLogin(); throw null; }
      if (!r.ok) throw new Error(String(r.status));
      base.current = await r.json();
      sending.current = [];
      tries.current = 0; read.current = Date.now();
      render();
      setState(queue.current.length ? 'waiting' : 'saved');
      if (queue.current.length) timer.current = setTimeout(() => sync(), WAIT);
    } catch (e) {
      queue.current = [...sending.current, ...queue.current];
      sending.current = [];
      if (e) { setState('offline'); timer.current = setTimeout(() => sync(), Math.min(600_000, 30_000 * 2 ** tries.current++)); }
    }
  }, [onLogin, render]);

  const change = useCallback((ops: Op[]) => {
    const paths = new Set(ops.map((o) => o.p.join('/')));
    queue.current = [...queue.current.filter((o) => !paths.has(o.p.join('/'))), ...ops];
    render();
    setState('waiting');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => sync(), WAIT);
  }, [render, sync]);

  useEffect(() => {
    base.current = load<Doc>(BASE);
    queue.current = load<Op[]>(QUEUE) ?? [];
    render();
    sync();
    const seen = () => {
      if (document.visibilityState === 'visible') { if (queue.current.length || Date.now() - read.current > 60_000) sync(); }
      else if (queue.current.length) sync(true);
    };
    const online = () => sync();
    document.addEventListener('visibilitychange', seen);
    addEventListener('online', online);
    return () => { document.removeEventListener('visibilitychange', seen); removeEventListener('online', online); clearTimeout(timer.current); };
  }, [render, sync]);

  return { doc, state, change, sync };
}
export const clearDevice = () => { Object.keys(localStorage).filter((k) => k.startsWith('planner-')).forEach((k) => localStorage.removeItem(k)); };
export const hasUnsaved = () => (load<Op[]>(QUEUE) ?? []).length > 0;
