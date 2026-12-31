import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { BlobNotFoundError, BlobPreconditionFailedError, get, put } from '@vercel/blob';

export type Stored = { text: string; etag: string };

// PLANNER_DATA_DIR keeps files on disk for local work. Online, everything goes to the private Blob store.
const dir = process.env.PLANNER_DATA_DIR;
const tag = (s: string) => createHash('sha1').update(s).digest('hex');

function readLocal(name: string): Stored | null {
  const path = `${dir}/${name}`;
  if (!existsSync(path)) return null;
  const text = readFileSync(path, 'utf8');
  return { text, etag: tag(text) };
}

export async function read(name: string): Promise<Stored | null> {
  if (dir) {
    return readLocal(name);
  }
  try {
    const r = await get(name, { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return { text: await new Response(r.stream).text(), etag: r.blob.etag.replace(/^W\//, '') };
  } catch (e) {
    if (e instanceof BlobNotFoundError) return null;
    throw e;
  }
}

/** Writes only if the file is still the version we read. Returns false if something else wrote first. */
export async function write(name: string, text: string, prev: Stored | null): Promise<boolean> {
  if (dir) {
    const now = readLocal(name); // no await from here to the write, so two saves cannot cross
    if ((now?.etag ?? null) !== (prev?.etag ?? null)) return false;
    mkdirSync(dirname(`${dir}/${name}`), { recursive: true });
    writeFileSync(`${dir}/${name}`, text);
    return true;
  }
  try {
    await put(name, text, {
      access: 'private', contentType: 'application/json', cacheControlMaxAge: 60,
      ...(prev ? { allowOverwrite: true, ifMatch: prev.etag } : { allowOverwrite: false }),
    });
    return true;
  } catch (e) {
    if (e instanceof BlobPreconditionFailedError) return false;
    if (!prev && (await read(name))) return false;
    throw e;
  }
}
