import { status } from '../../../lib/auth.ts';
import { read, write } from '../../../lib/store.ts';

export const dynamic = 'force-dynamic';
const IDS = ['hanuman', 'japji', 'jaap', 'tavprasad', 'chaupai', 'anand', 'rehras', 'nightpaath'];
const headers = { 'Cache-Control': 'no-store' };
const no = (error: string, code: number) => Response.json({ error }, { status: code });

/** The paath texts, exactly as the owner adds them. Kept apart from the planner so daily saves stay small. */
export async function GET() {
  if ((await status()) !== 'in') return no('Log in first.', 401);
  const f = await read('texts.json');
  return Response.json(f ? JSON.parse(f.text) : {}, { headers });
}

export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return no('Send JSON.', 415);
  if ((await status()) !== 'in') return no('Log in first.', 401);
  const b = await req.json().catch(() => null);
  if (!IDS.includes(b?.id) || typeof b.text !== 'string') return no('That text could not be read.', 400);
  if (b.text.length > 400_000) return no('That text is too long. Add one paath at a time.', 413);
  for (let i = 0; i < 6; i++) {
    const f = await read('texts.json');
    const all: Record<string, string> = f ? JSON.parse(f.text) : {};
    if (b.text.trim()) all[b.id] = b.text; else delete all[b.id];
    if (await write('texts.json', JSON.stringify(all), f)) return Response.json(all, { headers });
    await new Promise((r) => setTimeout(r, 80 * (i + 1)));
  }
  return no('Another device is saving. Try again.', 409);
}
