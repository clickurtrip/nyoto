import { NextResponse } from 'next/server';
import { loadInvite } from '@/lib/public';
import { allow } from '@/lib/rate-limit';
import { forgetGuest } from '@/lib/forget';
import { jsonError, readJson } from '@/lib/api';

export const runtime = 'nodejs';

/** A guest asks us to delete their information. Only the person holding their own invitation link can do this. */
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const inv = loadInvite(token);
  if (!inv) return jsonError('This invitation link is not valid', 404);
  if (!allow(`forget:${token}`, 5, 60 * 60 * 1000)) return jsonError('Please wait a little and try again.', 429);
  const body = (await readJson(req)) as { confirm?: boolean } | null;
  if (body?.confirm !== true) return jsonError('Please confirm that you want your information deleted.');
  await forgetGuest(inv.guest);
  return NextResponse.json({ ok: true });
}
