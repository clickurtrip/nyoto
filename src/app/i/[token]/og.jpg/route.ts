import { NextResponse } from 'next/server';
import { getGuestImage } from '@/lib/imaging/store';
import { loadInvite } from '@/lib/public';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const inv = loadInvite((await ctx.params).token);
  if (!inv) return new NextResponse('Not found', { status: 404 });
  const buf = await getGuestImage(inv.event, inv.guest, 'og');
  if (!buf) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(new Uint8Array(buf), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600', 'X-Robots-Tag': 'noindex' },
  });
}
