import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { guests } from '@/lib/schema';
import { allow } from '@/lib/rate-limit';
import { loadInvite, looksLikeBot } from '@/lib/public';
import { readJson } from '@/lib/api';

export const runtime = 'nodejs';

/** The guest's browser reports that the video started or finished playing. */
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const inv = loadInvite(token);
  if (!inv || !inv.event.videoUrl) return NextResponse.json({ ok: false }, { status: 404 });
  if (looksLikeBot(req.headers.get('user-agent'))) return NextResponse.json({ ok: true, counted: false });
  if (!allow(`video:${token}`, 20, 60 * 60 * 1000)) return NextResponse.json({ ok: true, counted: false });
  const body = (await readJson(req)) as { type?: string } | null;
  const now = Date.now();
  if (body?.type === 'play') {
    db.update(guests).set({ videoPlayAt: inv.guest.videoPlayAt ?? now }).where(eq(guests.id, inv.guest.id)).run();
  } else if (body?.type === 'end') {
    db.update(guests).set({ videoPlayAt: inv.guest.videoPlayAt ?? now, videoEndAt: inv.guest.videoEndAt ?? now }).where(eq(guests.id, inv.guest.id)).run();
  } else return NextResponse.json({ ok: false }, { status: 400 });
  return NextResponse.json({ ok: true, counted: true });
}
