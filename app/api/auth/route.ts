import { blocked, endSession, login, setUp, status } from '../../../lib/auth.ts';

export const dynamic = 'force-dynamic';
const no = (error: string, code: number) => Response.json({ error }, { status: code });

export async function GET() {
  return Response.json({ status: await status() }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return no('Send JSON.', 415);
  const b = await req.json().catch(() => null);
  if (b?.action === 'logout') { await endSession(); return Response.json({ ok: true }); }
  if (blocked()) return no('Too many tries. Wait a minute, then try again.', 429);
  const password = typeof b?.password === 'string' ? b.password.slice(0, 200) : '';
  if (b?.action === 'setup') {
    if (password.length < 10) return no('Use at least 10 characters for the password.', 400);
    return (await setUp(String(b.code ?? '').slice(0, 100), password))
      ? Response.json({ ok: true }) : no('That setup code is wrong or already used.', 401);
  }
  return (await login(password)) ? Response.json({ ok: true }) : no('That password is not right.', 401);
}
