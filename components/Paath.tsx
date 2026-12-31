'use client';
import { useEffect, useRef, useState } from 'react';
import { clock, getTrack, readyBell, ringBell, saveTrack, useAwake, useNow, useSaved } from './device.ts';
import { Back, FormTop, Ring } from './ui.tsx';

export type Step = { id: string; name: string; done: boolean };
type Run = { set: string; id: string; startedAt: number; count: number } | null;
const MINUTES = 15, ROUNDS = 3;
const HAS_MUSIC = ['meditation', 'hanuman'];

function TextEditor({ step, text, onSaved, onClose }: { step: Step; text: string; onSaved: (all: Record<string, string>) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(text);
  const [error, setError] = useState('');
  const save = async () => {
    const r = await fetch('/api/texts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: step.id, text: draft }) }).catch(() => null);
    if (!r) return setError('No connection. Try again when you are online.');
    if (!r.ok) return setError((await r.json().catch(() => ({ error: 'That did not save. Try again.' }))).error);
    onSaved(await r.json()); onClose();
  };
  return (
    <div className="glass editor">
      <FormTop title={step.name} onBack={onClose} />
      <label><span className="unseen">Text of {step.name}</span><textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste the full text here" /></label>
      <label className="second file">Choose a .txt file<input type="file" accept=".txt,text/plain" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setDraft(await f.text()); }} /></label>
      <p role="alert" className="error">{error}</p>
      <button className="main" onClick={save}>Save text</button>
    </div>
  );
}

/** Walks through a set one step at a time. Each step waits for Start, and stops its music when it is done. */
export default function Paath({ title, set, steps, onDone, onClose }: { title: string; set: string; steps: Step[]; onDone: (id: string) => void; onClose: () => void }) {
  const [saved, setRun] = useSaved<Run>('planner-paath', null);
  const run = saved?.set === set && steps.some((s) => s.id === saved.id) ? saved : null;
  const [id, setId] = useState(() => run?.id ?? steps.find((s) => !s.done)?.id ?? (steps.length === 1 ? steps[0].id : ''));
  const [texts, setTexts] = useSaved<Record<string, string>>('planner-texts', {});
  const [size, setSize] = useSaved('planner-text-size', 21);
  const [track, setTrack] = useState<{ name: string; url: string } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const audio = useRef<HTMLAudioElement | null>(null);
  const step = steps.find((s) => s.id === id);
  const index = steps.findIndex((s) => s.id === id);
  const running = !!run && run.id === id;
  const now = useNow(running && id === 'meditation');
  const left = running ? run.startedAt + MINUTES * 60000 - now : MINUTES * 60000;
  useAwake(running);

  useEffect(() => {
    fetch('/api/texts', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((t) => t && setTexts(t)).catch(() => {});
    const a = new Audio();
    audio.current = a;
    a.onplay = () => setPlaying(true);
    a.onpause = () => setPlaying(false);
    return () => { a.pause(); a.removeAttribute('src'); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [version, setVersion] = useState(0);
  useEffect(() => {
    let url = '', gone = false;
    setTrack(null);
    if (HAS_MUSIC.includes(id)) getTrack(id).then((t) => {
      if (!t || gone) return;
      url = URL.createObjectURL(new Blob([t.data], { type: t.type || 'audio/mpeg' }));
      const a = audio.current!;
      a.src = url; a.loop = id === 'meditation';
      setTrack({ name: t.name, url });
    }).catch(() => setError('This phone could not open the saved music. Choose it again.'));
    return () => { gone = true; audio.current?.pause(); if (url) URL.revokeObjectURL(url); };
  }, [id, version]);

  const play = () => audio.current?.play().catch(() => setError('The music could not play. Try another file.'));
  const start = () => {
    readyBell(); setError('');
    setRun({ set, id, startedAt: Date.now(), count: 0 });
    if (track) {
      audio.current!.currentTime = 0;
      play();
      if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: step!.name, artist: title });
    }
    scrollTo(0, 0);
  };
  const go = (from: number) => { setRun(null); setId(steps.slice(from + 1).find((s) => !s.done)?.id ?? ''); scrollTo(0, 0); };
  const finish = () => { audio.current?.pause(); onDone(id); if (steps.length === 1) { setRun(null); onClose(); } else go(index); };
  const round = () => {
    const count = run!.count + 1;
    if (count >= ROUNDS) return finish();
    setRun({ ...run!, count });
    if (track) { audio.current!.currentTime = 0; play(); }
  };
  useEffect(() => { if (audio.current) audio.current.onended = running && id === 'hanuman' ? round : null; });
  useEffect(() => { if (running && id === 'meditation' && left <= 0) { ringBell(); finish(); } }, [left <= 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { audio.current?.pause(); onClose(); };
  const text = texts[id] ?? '';
  const canRead = id !== 'meditation';
  const addMusic = async (f?: File) => {
    if (!f) return;
    try { await saveTrack(id, f); setVersion(version + 1); setError(''); } catch { setError('This phone could not save that file. It may be out of space.'); }
  };

  return (
    <div className={'stage'} role="dialog" aria-modal="true" aria-label={title}>
      <div className="stage-top">{!editing && <Back onClick={close} />}
        {canRead && step && text && !editing && <span className="sizes"><button aria-label="Smaller text" onClick={() => setSize(Math.max(15, size - 2))}>A−</button><button aria-label="Larger text" onClick={() => setSize(Math.min(37, size + 2))}>A+</button></span>}
      </div>
      {!step ? (
        <div className="glass stage-mid"><h1>{title} complete</h1><p>{steps.filter((s) => s.done).length} of {steps.length} done today.</p><button className="main" onClick={close}>Back to today</button></div>
      ) : editing ? <TextEditor step={step} text={text} onSaved={setTexts} onClose={() => setEditing(false)} /> : (
        <>
          <div className="glass stage-mid">
            {steps.length > 1 && <p>Step {index + 1} of {steps.length}</p>}
            <h1>{step.name}</h1>
            {id === 'meditation' && <Ring value={(left / (MINUTES * 60000)) * 100}><strong className="clock" role="timer">{clock(left)}</strong><span>{running ? 'left' : 'minutes'}</span></Ring>}
            {id === 'hanuman' && running && <p className="count" aria-live="polite">{run.count} of {ROUNDS} done</p>}
            <p role="alert" className="error">{error}</p>
            {!running ? <>
              <button className="main" onClick={start}>Start {id === 'meditation' ? '15-minute timer' : step.name.replace(/^3 /, '')}</button>
              {steps.length > 1 && <button className="second" onClick={() => go(index)}>Skip for now</button>}
            </> : id === 'meditation' ? <button className="main" onClick={finish}>I'm done with meditation</button>
              : id === 'hanuman' ? <button className="main" onClick={round}>{run.count + 1 === ROUNDS ? 'Third one done' : 'This one is done'}</button> : null}
            {running && track && <button className="second" onClick={() => (playing ? audio.current!.pause() : play())}>{playing ? 'Pause music' : 'Play music'}</button>}
            {!running && HAS_MUSIC.includes(id) && <div className="setup">
              <p>{track ? `Music: ${track.name}` : 'No music yet.'}</p>
              <label className="link">{track ? 'Change music' : 'Choose music from this phone'}<input type="file" accept="audio/*,.mp3,.m4a,.wav" onChange={(e) => addMusic(e.target.files?.[0])} /></label>
            </div>}
            {canRead && !running && <button className="link" onClick={() => setEditing(true)}>{text ? 'Change the text' : 'Add the text to read here'}</button>}
          </div>
          {running && canRead && (text ? <article className="glass" style={{ fontSize: size }}>{text}</article> : <p className="empty">No text added yet. Go back and add it, or read from your own copy.</p>)}
          {running && canRead && id !== 'hanuman' && <button className="main" onClick={finish}>{step.name} is done</button>}
        </>
      )}
    </div>
  );
}
