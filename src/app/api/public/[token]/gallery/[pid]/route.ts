import { NextResponse } from 'next/server';
import { loadInvite } from '@/lib/public';
import { readPhoto } from '@/lib/gallery';

export const runtime = 'nodejs';

/** A guest's invitation page shows the event's photos. The link only works with a valid invitation token. */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string; pid: string }> }) {
  const { token, pid } = await ctx.params;
  const inv = loadInvite(token);
  if (!inv) return new NextResponse('Not found', { status: 404 });
  const buf = await readPhoto(inv.event.id, pid);
  if (!buf) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' } });
}
