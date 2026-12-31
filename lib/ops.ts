import type { Doc } from './plan.ts';

/** One change: set the value at a path, or delete it when v is null. */
export type Op = { p: string[]; v: unknown };
const ROOTS = ['days', 'settings', 'goals', 'fitness', 'scales', 'topics', 'reviews', 'events', 'gym', 'content', 'books', 'money', 'thoughts', 'food'];
const KEY = /^[\w-]{1,40}$/;
const BANNED = new Set(['__proto__', 'constructor', 'prototype']);

export function validOps(x: unknown): x is Op[] {
  return Array.isArray(x) && x.length > 0 && x.length <= 2000 && x.every((o) =>
    o && Array.isArray(o.p) && o.p.length >= 2 && o.p.length <= 5 && ROOTS.includes(o.p[0]) &&
    o.p.every((k: unknown) => typeof k === 'string' && KEY.test(k) && !BANNED.has(k)) &&
    o.v !== undefined && JSON.stringify(o.v).length <= 20000);
}
export function applyOps(doc: Doc, ops: Op[]): Doc {
  const next = structuredClone(doc);
  for (const { p, v } of ops) {
    let at = next as unknown as Record<string, any>;
    for (const k of p.slice(0, -1)) {
      if (typeof at[k] !== 'object' || at[k] === null) at[k] = {};
      at = at[k];
    }
    const last = p[p.length - 1];
    if (v === null) delete at[last]; else at[last] = v;
  }
  return next;
}
