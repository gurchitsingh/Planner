'use client';
import { useState, type ReactNode } from 'react';
import { targetsFor } from '../lib/diet.ts';
import { fmt } from '../lib/dates.ts';
import { settingsFor, type Settings } from '../lib/plan.ts';
import { useWide } from './device.ts';
import { Fold, NumberBox, Remove, newId, num, type ViewProps } from './ui.tsx';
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
  ['stepTarget', 'Steps', 'steps'], ['naamTarget', 'Waheguru naam jap', 'jap'],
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
  const targets = targetsFor(doc, today);
  const measured = (id: string) => {
    const day = Object.keys(doc.fitness).filter((d) => d <= today && doc.fitness[d][id] !== undefined).sort().pop();
    return day === undefined ? undefined : doc.fitness[day][id];
  };
  /** Keeps a typed number only if it makes sense, and says why not otherwise. */
  const within = (name: string, n: number | null, min: number, max: number, save: (n: number) => void) => {
    if (n === null || n < min || n > max) return setMessage(`${name} needs to be from ${min} to ${max}. This is not saved.`);
    setMessage('');
    save(n);
  };
  const body = (id: string, name: string, unit: string, min: number, max: number) => (
    <Line label={name}><NumberBox label={name} value={measured(id)} empty onSave={(n) => within(name, n, min, max, (v) => change([{ p: ['fitness', today, id], v }]))} /><span className="unit">{unit}</span></Line>
  );
  const goal = (id: string, key: 'current' | 'target', name: string, unit: string, max: number) => doc.goals[id] && (
    <Line label={name}><NumberBox label={name} value={doc.goals[id][key]} onSave={(n) => within(name, n, 0, max, (v) => change([{ p: ['goals', id, key], v }]))} /><span className="unit">{unit}</span></Line>
  );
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
      <div className="board settings"><div className="wide">
      <Fold key={`My details ${wide}`} open title="My details">
        <div className="lines two-up">
          {body('weight', 'Weight', 'kg', 30, 250)}
          {body('height', 'Height', 'cm', 120, 230)}
          <Line label="Birth year"><input className="num" inputMode="numeric" aria-label="Birth year" key={draft.born} defaultValue={draft.born} onBlur={(e) => within('Birth year', Number(e.target.value), 1940, 2020, (born) => born !== draft.born && put({ born }))} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /><span className="unit" /></Line>
          <Line label="Protein a day"><NumberBox label="Protein a day" value={draft.protein} onSave={(n) => within('Protein', n, 30, 300, (protein) => put({ protein }))} /><span className="unit">g</span></Line>
          <Line label="Sleep a night"><NumberBox label="Sleep a night" value={draft.sleepTarget} onSave={(n) => within('Sleep', n, 4, 12, (sleepTarget) => put({ sleepTarget }))} /><span className="unit">h</span></Line>
          {goal('cgpa', 'current', 'CGPA now', '', 10)}
          {goal('cgpa', 'target', 'CGPA goal', '', 10)}
          {goal('income', 'target', 'Monthly income goal', '₹', 1e9)}
        </div>
        {targets && <p className="total">{num(targets.aims[0].value, 0)} kcal and {targets.aims[1].value} g protein a day. Goal weight {targets.goalWeight} kg.</p>}
      </Fold>
      </div><div className="a">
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
