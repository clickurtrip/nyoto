import { NextResponse } from 'next/server';
import { eq, and } from 'drizzle-orm';
import { db } from '@/lib/db';
import { guests } from '@/lib/schema';
import { eventGuard, jsonError } from '@/lib/api';
import { getDesign } from '@/lib/imaging/designs';
import { renderCard } from '@/lib/imaging/render';
import { SAMPLE_GUEST } from '@/lib/tokens';

export const runtime = 'nodejs';

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const design = getDesign(g.event.id);
  if (!design) return jsonError('No design yet', 404);
  const url = new URL(req.url);
  const gid = url.searchParams.get('guest');
  let guest: { name: string; pax: number; groupName: string | null } = SAMPLE_GUEST;
  if (gid && gid !== 'sample') {
    const row = db.select().from(guests).where(and(eq(guests.id, gid), eq(guests.eventId, g.event.id))).get();
    if (row) guest = row;
  }
  const w = Math.min(1200, Math.max(300, Number(url.searchParams.get('w')) || 760));
  const buf = await renderCard(design, g.event, guest, { maxWidth: w, quality: 82 });
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=300' } });
}
