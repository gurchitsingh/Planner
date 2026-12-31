import { status } from '../../../lib/auth.ts';
import { read, write } from '../../../lib/store.ts';
import { applyOps, validOps } from '../../../lib/ops.ts';
import { seedDoc, type Doc } from '../../../lib/plan.ts';

export const dynamic = 'force-dynamic';
/** Vercel locks the storage for 30 days after 2,000 saves in a month on the free plan. This stops well before. Unsent changes stay on the device. */
const MOST = 1700;
const headers = { 'Cache-Control': 'no-store' };

function loadPlanner(file: { text: string } | null): Doc {
  const doc: Doc = file ? JSON.parse(file.text) : seedDoc();
  const schedule = process.env.PLANNER_JAN27_EVENTS;
  if (schedule && !doc.importedJanuarySchedule) {
    doc.events = { ...JSON.parse(schedule), ...doc.events };
    doc.importedJanuarySchedule = true;
  }
  if (doc.importedJanuarySchedule && doc.events) {
    for (const day of ['06', '08', '11', '13', '18', '20', '22']) {
      const key = 'sem3-' + day, event = doc.events[key];
      if (event?.title === 'Semester 3 end-term exam' && event.date === '2027-01-' + day && Object.keys(event).length === 2) {
        delete doc.events[key];
      }
    }
  }
  return doc;
}

export async function GET() {
  if ((await status()) !== 'in') return Response.json({ error: 'Log in first.' }, { status: 401 });
  const f = await read('planner.json');
  return Response.json(loadPlanner(f), { headers });
}

export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return Response.json({ error: 'Send JSON.' }, { status: 415 });
  if ((await status()) !== 'in') return Response.json({ error: 'Log in first.' }, { status: 401 });
  const ops = (await req.json().catch(() => null))?.ops;
  if (!validOps(ops)) return Response.json({ error: 'Those changes could not be read.' }, { status: 400 });
  for (let i = 0; i < 6; i++) {
    const f = await read('planner.json');
    const month = new Date().toISOString().slice(0, 7), old = loadPlanner(f);
    const n = old.saves?.month === month ? old.saves.n + 1 : 1;
    if (n > MOST) return Response.json({ error: 'Saving is paused until next month to stay on the free plan.' }, { status: 503 });
    const doc: Doc = { ...applyOps(old, ops), saves: { month, n } };
    if (await write('planner.json', JSON.stringify(doc), f)) {
      // Keep the version from before each month's first save. If a copy exists already, nothing happens.
      if (f && n === 1) await write(`backup/${month}.json`, f.text, null).catch(() => {});
      return Response.json(doc, { headers });
    }
    await new Promise((r) => setTimeout(r, 80 * (i + 1)));
  }
  return Response.json({ error: 'Another device is saving. Try again.' }, { status: 409 });
}
