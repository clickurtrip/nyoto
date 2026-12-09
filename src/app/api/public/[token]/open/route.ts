import { NextResponse } from 'next/server';
import { loadInvite } from '@/lib/public';
import { isBrowserCall, recordOpen } from '@/lib/opens';
import { allow } from '@/lib/rate-limit';

export const runtime = 'nodejs';

/** Called by the invitation page in the guest's browser, as a second chance to count the open. */
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const inv = loadInvite(token);
  if (!inv) return NextResponse.json({ ok: false }, { status: 404 });
  if (!isBrowserCall(req.headers.get('user-agent'))) return NextResponse.json({ ok: true, counted: false });
  if (!allow(`open:${token}`, 30, 60 * 60 * 1000)) return NextResponse.json({ ok: true, counted: false });
  return NextResponse.json({ ok: true, counted: recordOpen(inv.guest.id, req.headers.get('user-agent')) });
}
