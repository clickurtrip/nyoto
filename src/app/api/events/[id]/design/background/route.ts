import fs from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { eventGuard, jsonError } from '@/lib/api';
import { filePath } from '@/lib/db';
import { getDesign } from '@/lib/imaging/designs';
import { getSharp } from '@/lib/imaging/fonts';

export const runtime = 'nodejs';

/** The card picture without any text, for the live editor. The browser keeps it, so it is fetched once per picture. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params);
  if (g.err) return g.err;
  const design = getDesign(g.event.id);
  if (!design) return jsonError('No design yet', 404);
  const w = Math.min(1400, Math.max(300, Number(new URL(req.url).searchParams.get('w')) || 1000));
  const sharp = await getSharp();
  const buf = await sharp(await fs.readFile(filePath(design.bgFile)))
    .resize(Math.min(w, design.width), null, { fit: 'inside' })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 85 })
    .toBuffer();
  // The address carries the picture's own file name (f=), so a new picture always gets a new address.
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400, immutable' } });
}
