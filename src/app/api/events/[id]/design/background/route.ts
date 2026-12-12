import fs from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { eventGuard, jsonError } from '@/lib/api';
import { filePath } from '@/lib/db';
import { BG_MISSING_MESSAGE, ensureDesignBg, getDesign } from '@/lib/imaging/designs';
import { getSharp } from '@/lib/imaging/fonts';

export const runtime = 'nodejs';

/** The card picture without any text, for the live editor. The browser keeps it, so it is fetched once per picture. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const design = getDesign(g.event.id);
  if (!design) return jsonError('No design yet', 404);
  if ((await ensureDesignBg(design)) === 'missing') return jsonError(BG_MISSING_MESSAGE, 404);
  const fresh = getDesign(g.event.id) ?? design;
  const w = Math.min(1400, Math.max(300, Number(new URL(req.url).searchParams.get('w')) || 1000));
  let buf: Buffer;
  try {
    const sharp = await getSharp();
    buf = await sharp(await fs.readFile(filePath(fresh.bgFile)))
      .resize(Math.min(w, fresh.width), null, { fit: 'inside' })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch (e) {
    console.error(`[design] could not open the card picture for event ${g.event.id}: ${fresh.bgFile}`, e);
    return jsonError('The card picture could not be opened on the server. Tap "Change card" and upload it again as a JPG or PNG.', 500);
  }
  // The address carries the picture's own file name (f=), so a new picture always gets a new address.
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400, immutable' } });
}
