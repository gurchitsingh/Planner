import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { read, write } from './store.ts';

// One owner, one password. The one-time setup code (SETUP_CODE) lets the owner choose it.
// Changing SETUP_CODE in Vercel allows a new password to be set, which also signs out every device.
type Auth = { salt: string; hash: string; setup: string };
const COOKIE = 'planner';
const YEAR = 365 * 86400;

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET is missing');
  return s;
};
const mac = (s: string) => createHmac('sha256', secret()).update(s).digest('hex');
const same = (a: string, b: string) => {
  const x = Buffer.from(mac(a)), y = Buffer.from(mac(b));
  return timingSafeEqual(x, y);
};
const hashOf = (password: string, salt: string) => scryptSync(password, salt, 32).toString('hex');

let cached: { auth: Auth | null; at: number } | null = null;
async function loadAuth(): Promise<Auth | null> {
  if (cached && Date.now() - cached.at < 300_000) return cached.auth;
  const f = await read('auth.json');
  const auth: Auth | null = f ? JSON.parse(f.text) : null;
  // Each route can run on its own server, so "no password yet" is never remembered: another one may set it any moment.
  cached = isSetUp(auth) ? { auth, at: Date.now() } : null;
  return auth;
}
const setupMark = () => mac('setup:' + (process.env.SETUP_CODE ?? ''));
const isSetUp = (a: Auth | null): a is Auth => !!a && a.setup === setupMark();

let fails = 0, blockedUntil = 0;
export const blocked = () => Date.now() < blockedUntil;
function failed() {
  if (++fails >= 8) { blockedUntil = Date.now() + 60_000; fails = 0; }
  return false;
}

async function startSession(a: Auth) {
  const exp = String(Math.floor(Date.now() / 1000) + YEAR);
  (await cookies()).set(COOKIE, `${exp}.${mac(`${exp}.${a.salt}`)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production' && !process.env.PLANNER_DATA_DIR,
    sameSite: 'lax', path: '/', maxAge: YEAR,
  });
}
export async function endSession() { (await cookies()).delete(COOKIE); }

export async function status(): Promise<'in' | 'out' | 'setup'> {
  const a = await loadAuth();
  if (!isSetUp(a)) return 'setup';
  const [exp, sig] = ((await cookies()).get(COOKIE)?.value ?? '').split('.');
  return exp && sig && Number(exp) > Date.now() / 1000 && same(sig, mac(`${exp}.${a.salt}`)) ? 'in' : 'out';
}

export async function login(password: string): Promise<boolean> {
  const a = await loadAuth();
  if (!isSetUp(a) || !same(hashOf(password, a.salt), a.hash)) return failed();
  fails = 0;
  await startSession(a);
  return true;
}

export async function setUp(code: string, password: string): Promise<boolean> {
  const expected = process.env.SETUP_CODE;
  const prev = await read('auth.json');
  if (!expected || isSetUp(prev && JSON.parse(prev.text)) || !same(code.trim(), expected)) return failed();
  const salt = randomBytes(16).toString('hex');
  const auth: Auth = { salt, hash: hashOf(password, salt), setup: setupMark() };
  if (!(await write('auth.json', JSON.stringify(auth), prev))) return false;
  cached = { auth, at: Date.now() };
  fails = 0;
  await startSession(auth);
  return true;
}
