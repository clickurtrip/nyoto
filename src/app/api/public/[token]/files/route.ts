import { NextResponse } from 'next/server';
import { allow } from '@/lib/rate-limit';
import { loadInvite } from '@/lib/public';
import { jsonError } from '@/lib/api';
import { KINDS, MAX_UPLOAD_BYTES, UploadError, isKind, saveGuestFile, type Kind } from '@/lib/guest-files';

export const runtime = 'nodejs';

const enabled = (e: { collectId: boolean; collectTicket: boolean; collectPhoto: boolean }, k: Kind) => (k === 'id' ? e.collectId : k === 'ticket' ? e.collectTicket : e.collectPhoto);

/** A guest adds a photo, ID card or ticket from their invitation page. */
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const inv = loadInvite(token);
  if (!inv) return jsonError('This invitation link is not valid', 404);
  if (!allow(`upl:${token}`, 40, 60 * 60 * 1000)) return jsonError('Too many uploads in a row. Please wait a little and try again.', 429);
  if (Number(req.headers.get('content-length') || 0) > MAX_UPLOAD_BYTES * 4 + 1024 * 1024) return jsonError('Those files are too large. Please send fewer or smaller files.', 413);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError('Choose a file to upload');
  }
  const kind = form.get('kind');
  if (!isKind(kind) || !enabled(inv.event, kind)) return jsonError('This is not being collected for this event', 400);
  if (kind !== 'photo' && !inv.guest.docsConsentAt && form.get('consent') !== '1') return jsonError('Please tick the box to agree before uploading', 400);
  const files = form.getAll('file').filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return jsonError('Choose a file to upload');
  if (files.length > KINDS[kind].max) return jsonError(`You can add up to ${KINDS[kind].max} files here`);
  const saved = [];
  try {
    for (const f of files) saved.push(await saveGuestFile({ eventId: inv.event.id, guestId: inv.guest.id, kind, buf: Buffer.from(await f.arrayBuffer()), name: f.name, source: 'web' }));
  } catch (e) {
    if (e instanceof UploadError) return jsonError(e.message, 400);
    throw e;
  }
  return NextResponse.json({ files: saved.map((r) => ({ id: r.id, kind: r.kind, mime: r.mime })) });
}
