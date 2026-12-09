import { NextResponse } from 'next/server';
import { eventGuard, jsonError } from '@/lib/api';
import { MAX_GALLERY, addPhoto, photosOf } from '@/lib/gallery';
import { MAX_UPLOAD_BYTES, UploadError } from '@/lib/guest-files';
import { allow } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  return NextResponse.json({ photos: photosOf(g.event.id).map((p) => ({ id: p.id })), max: MAX_GALLERY });
}

/** Adds one photo (the page sends them one at a time so a slow phone connection can show progress). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  if (!allow(`gal:${g.event.id}`, 40, 60 * 60 * 1000)) return jsonError('Too many uploads in a row. Please wait a little and try again.', 429);
  if (Number(req.headers.get('content-length') || 0) > MAX_UPLOAD_BYTES + 1024 * 1024) return jsonError('That photo is larger than 10 MB. Please choose a smaller one.', 413);
  let form: FormData;
  try { form = await req.formData(); } catch { return jsonError('Choose a photo to upload'); }
  const f = form.get('file');
  if (!(f instanceof File) || f.size === 0) return jsonError('Choose a photo to upload');
  try {
    const row = await addPhoto(g.event.id, Buffer.from(await f.arrayBuffer()));
    return NextResponse.json({ photo: { id: row.id } });
  } catch (e) {
    if (e instanceof UploadError) return jsonError(e.message, 400);
    throw e;
  }
}
