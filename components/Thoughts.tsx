'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { TINTS, tint } from '../lib/colour.ts';
import type { Thought } from '../lib/plan.ts';
import { useSaved } from './device.ts';
import { FormTop, Remove, Write, newId, type ViewProps } from './ui.tsx';

const when = (at: number) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const COLOURS = Object.values(TINTS);
/** A block keeps its colour, because the colour comes from when it was saved. */
const colourOf = (t: Thought) => COLOURS[Math.floor(t.at / 1000) % COLOURS.length];
/** About how many lines a block takes, plus its date. */
const size = (t: Thought) => 3 + t.text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 18)), 0);

/** One thought, opened from its block. */
function Open({ t, onSave, onRemove, onClose }: { t: Thought; onSave: (text: string) => void; onRemove: () => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), gone = useRef(false); // the box saves as it closes, which must not bring a removed thought back
  useEffect(() => { box.current!.showModal(); box.current!.focus(); }, []);
  return (
    <dialog ref={box} tabIndex={-1} className="glass lift thought" aria-label="Your thought" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div>
        <FormTop title="Your thought" onBack={() => box.current!.close()} />
        <Write label="Thought" placeholder="" value={t.text} onSave={(v) => { if (v && !gone.current) onSave(v); }} />
        <small>{when(t.at)}</small>
        <button className="main" onClick={() => box.current!.close()}>Done</button>
        <Remove big what="this thought" onClick={() => { gone.current = true; onRemove(); }} />
      </div>
    </dialog>
  );
}

/** Quick thoughts to keep for later. Each one is a block as tall as its text, newest at the top. A half-typed one stays on the phone until it is saved. */
export default function Thoughts({ doc, change }: ViewProps) {
  const [draft, setDraft] = useSaved('planner-thought', '');
  const [find, setFind] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const all = Object.entries(doc.thoughts ?? {}).sort(([, a], [, b]) => b.at - a.at);
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const list = all.filter(([, t]) => words.every((w) => t.text.toLowerCase().includes(w)));
  // Each block goes under the shorter column, so the two stay level and the newest stay on top.
  const columns: [string, Thought][][] = [[], []], tall = [0, 0];
  for (const x of list) { const c = tall[1] < tall[0] ? 1 : 0; columns[c].push(x); tall[c] += size(x[1]); }
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const id = newId();
    change([{ p: ['thoughts', id], v: { text: draft.trim(), at: Date.now() } }]);
    setDraft(''); setFind(''); setAdded(id);
  };
  const remove = (id: string) => { setOpen(null); change([{ p: ['thoughts', id], v: null }]); };
  return (
    <div className="thoughts">
      <form className="glass lift capture" onSubmit={save}>
        <label htmlFor="thought">What do you want to remember?</label>
        <textarea id="thought" value={draft} maxLength={6000} placeholder="Approach this client by showing them a demo first" onChange={(e) => setDraft(e.target.value)} />
        <button className="main" disabled={!draft.trim()}>Save thought</button>
      </form>
      <>{all.length > 3 && <input className="find" type="search" aria-label="Search your thoughts" placeholder="Search your thoughts" value={find} onChange={(e) => setFind(e.target.value)} />}
      {!list.length && all.length > 0 && <p className="foot">No thoughts match that search.</p>}
      {list.length > 0 && <div className="blocks">{columns.map((c, i) => <ul key={i}>{c.map(([id, t]) => (
        <li key={id} className={id === added ? 'new' : undefined} style={tint(colourOf(t))}><button onClick={() => setOpen(id)}><span>{t.text}</span><small>{when(t.at)}</small></button></li>))}</ul>)}</div>}
      {open && doc.thoughts?.[open] && <Open key={open} t={doc.thoughts[open]} onClose={() => setOpen(null)} onRemove={() => remove(open)} onSave={(text) => change([{ p: ['thoughts', open, 'text'], v: text }])} />}
      </>
    </div>
  );
}
