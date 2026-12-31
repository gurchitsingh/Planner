'use client';
import { useState, type ReactNode } from 'react';
import { fmt } from '../lib/dates.ts';
import { settingsFor, type Settings } from '../lib/plan.ts';
import { useWide } from './device.ts';
import { Fold, NumberBox, Remove, newId, type ViewProps } from './ui.tsx';
import { clearDevice, hasUnsaved } from './useSync.ts';

const POINTS: [keyof Settings['points'], string][] = [
  ['wake', 'Wake at Amrit Vela'], ['paath', 'Morning meditation and paath'], ['cfa', 'CFA study'], ['app', 'App building or marketing'],
  ['calls', 'Cold calls'], ['gym', 'Gym'], ['steps', '10K steps'], ['sleep', 'Sleep'], ['rehras', 'Rehras Sahib'], ['naam', 'Waheguru naam jap'], ['nightpaath', 'Night paath'],
];
type NumKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
const AMOUNTS: [NumKey, string, string][] = [
  ['cfaHours', 'CFA study, normal day', 'hours'], ['cfaLongHours', 'CFA study, long day', 'hours'], ['examHours', 'Exam study', 'hours'],
  ['callTarget', 'Cold calls', 'calls'], ['callBonusAt', 'Cold calls for the bonus', 'calls'], ['callBonusPoints', 'Bonus', 'points'],
  ['contentPoints', 'First content of the week', 'points'], ['contentMorePoints', 'Second and third content', 'points'],
  ['screenLow', 'Screen time limit, nothing done', 'hours'], ['screenHigh', 'Screen time limit, all done', 'hours'],
  ['readPages', 'Most book pages a day', 'pages'], ['readPoints', 'Reading bonus', 'points'],
  ['stepTarget', 'Steps', 'steps'], ['sleepTarget', 'Sleep', 'hours'], ['naamTarget', 'Waheguru naam jap', 'jap'],
];
const DAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`);
const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
const Line = ({ label, children }: { label: string; children: ReactNode }) => <div className="line"><span>{label}</span><div className="edit">{children}</div></div>;

export default function SettingsView({ doc, today, change, sync }: ViewProps & { sync: () => Promise<void> }) {
  const saved = settingsFor(doc, today);
  const [draft, setDraft] = useState<Settings>(saved);
  const [message, setMessage] = useState('');
  const wide = useWide();
  const total = POINTS.reduce((n, [k]) => n + draft.points[k], 0);
  /** Every change saves by itself, unless it would break the plan. */
  const put = (part: Partial<Settings>) => {
    const next = { ...draft, ...part }, bad = Object.values(next.exams).find((e) => !e.from || !e.to || e.from > e.to);
    setDraft(next);
    if (bad) return setMessage(`${bad.name || 'An exam period'} ends before it starts, so this is not saved yet. Fix its dates.`);
    if (!Object.values(next.points).some((n) => n > 0)) return setMessage('Give at least one task some points. This is not saved yet.');
    setMessage('');
    change([{ p: ['settings', today], v: next }]);
  };
  const setExam = (id: string, part: object) => put({ exams: { ...draft.exams, [id]: { ...draft.exams[id], ...part } } });
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }));
    a.download = `planner-${today}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const logout = async () => {
    await sync();
    if (hasUnsaved()) return setMessage('Some changes are not saved yet. Go online, then log out.');
    const r = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"action":"logout"}' }).catch(() => null);
    if (!r?.ok) return setMessage('No connection. Go online, then log out.');
    clearDevice();
    location.reload();
  };

  return (
    <>
      <div className="board settings"><div className="a">
      <Fold key={`Points ${wide}`} open={wide} title="Points">
        {POINTS.map(([k, name]) => <Line key={k} label={name}><NumberBox label={`${name} points`} value={draft.points[k]} onSave={(n) => put({ points: { ...draft.points, [k]: n ?? 0 } })} /></Line>)}
        <p className={total === 100 ? 'total' : 'total off'}>{total === 100 ? 'Adds up to 100.' : `Adds up to ${total}, not 100.`}</p>
      </Fold>
      </div><div className="wide">
      <Fold key={`Daily amounts ${wide}`} open={wide} title="Daily amounts">
        <div className="lines two-up">
        <Line label="Wake-up time"><input type="time" aria-label="Wake-up time" value={draft.wakeTime} onChange={(e) => e.target.value && put({ wakeTime: e.target.value })} /></Line>
        {AMOUNTS.map(([k, name, unit]) => <Line key={k} label={name}><NumberBox label={name} value={draft[k]} onSave={(n) => put({ [k]: n ?? 0 })} /><span className="unit">{unit}</span></Line>)}
        </div>
        <h3>Long study days</h3>
        <div className="chips">{DAYS.map((d) => <button key={d} aria-pressed={draft.longDays.includes(d)} onClick={() => put({ longDays: flip(draft.longDays, d) })}>{DAY_NAMES[d]}</button>)}</div>
      </Fold>
      </div><div className="b">
      <Fold key={`Study and exam dates ${wide}`} open={wide} title="Study and exam dates">
        <Line label="Scores count from"><input type="date" aria-label="Scores count from" value={draft.startDate} onChange={(e) => e.target.value && put({ startDate: e.target.value })} /></Line>
        <Line label="CFA exam date"><input type="date" aria-label="CFA exam date" value={draft.cfaExamDate} onChange={(e) => e.target.value && put({ cfaExamDate: e.target.value })} /></Line>
        <h3>App months</h3>
        <div className="chips months">{MONTHS.map((m) => <button key={m} aria-pressed={draft.appMonths.includes(m)} onClick={() => put({ appMonths: flip(draft.appMonths, m).sort() })}>{fmt(m + '-01', { month: 'short' })}</button>)}</div>
        <h3>Exam periods</h3>
        {Object.entries(draft.exams).map(([id, e]) => (
          <fieldset key={id}>
            <input aria-label="Exam name" value={e.name} maxLength={60} onChange={(x) => setExam(id, { name: x.target.value })} />
            <div className="edit"><input type="date" aria-label={`${e.name} starts`} value={e.from} onChange={(x) => setExam(id, { from: x.target.value })} /><span>to</span>
              <input type="date" aria-label={`${e.name} ends`} value={e.to} onChange={(x) => setExam(id, { to: x.target.value })} /></div>
            <Remove what={e.name || 'exam period'} onClick={() => { const { [id]: _, ...rest } = draft.exams; put({ exams: rest }); }} />
          </fieldset>
        ))}
        <button className="second" onClick={() => setExam(newId(), { name: 'Exams', from: today, to: today })}>Add exam period</button>
      </Fold>
      </div><div className="wide">
      <Fold key={`Your data ${wide}`} open={wide} title="Your data">
        <button className="second" onClick={download}>Download my data</button>
        <button className="second" onClick={logout}>Log out</button>
      </Fold>
      </div></div>
      {message && <p className="savebar" role="alert">{message}</p>}
    </>
  );
}
