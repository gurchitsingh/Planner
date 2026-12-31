import { getDocumentProxy } from 'unpdf';
import { status } from '../../../lib/auth.ts';
import { readFood, type Line } from '../../../lib/food.ts';

export const dynamic = 'force-dynamic';
const no = (error: string, code: number) => Response.json({ error }, { status: code, headers: { 'Cache-Control': 'no-store' } });

/** Reads the numbers in a nutrition PDF. The PDF itself is never kept. */
export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.startsWith('application/pdf')) return no('Choose a PDF.', 415);
  if ((await status()) !== 'in') return no('Log in first.', 401);
  const data = new Uint8Array(await req.arrayBuffer());
  if (data.length > 4_000_000) return no('This PDF is over 4 MB. Type the numbers in instead.', 413);
  const lines: Line[] = [];
  try {
    const pdf = await getDocumentProxy(data);
    for (let n = 1; n <= Math.min(pdf.numPages, 10); n++) {
      const rows: { y: number; cells: Line }[] = [];
      for (const i of (await (await pdf.getPage(n)).getTextContent()).items) {
        if (!('str' in i) || !i.str.trim()) continue;
        const x = i.transform[4], y = i.transform[5], near = Math.max(2, i.height * 0.4);
        let row = rows.find((r) => Math.abs(r.y - y) <= near);
        if (!row) rows.push((row = { y, cells: [] }));
        row.cells.push({ x, end: x + i.width, s: i.str });
      }
      for (const r of rows.sort((a, b) => b.y - a.y)) lines.push(r.cells.sort((a, b) => a.x - b.x));
    }
  } catch { return no('This PDF could not be opened. Type the numbers in instead.', 422); }
  if (!lines.length) return no('This PDF is a picture, so its numbers cannot be read. Type them in instead.', 422);
  const out = readFood(lines);
  if (!Object.keys(out.food).length) return no('No calories or macros found in this PDF. Type them in instead.', 422);
  return Response.json(out, { headers: { 'Cache-Control': 'no-store' } });
}
