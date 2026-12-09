import { NextResponse } from 'next/server';
import { z } from 'zod';
import { recordRsvp } from '@/lib/rsvp';
import { allow } from '@/lib/rate-limit';
import { loadInvite } from '@/lib/public';
import { rsvpAsked } from '@/lib/rsvp';
import { jsonError, readJson } from '@/lib/api';

export const runtime = 'nodejs';

const schema = z.object({
  status: z.enum(['yes', 'no', 'maybe']),
  pax: z.number().int().min(1).max(50).optional(),
  note: z.string().trim().max(300).optional(),
});

export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const inv = loadInvite(token);
  if (!inv) return jsonError('This invitation link is not valid', 404);
  if (!rsvpAsked(inv.event, inv.guest)) return jsonError('Replies are not being collected on this invitation', 403);
  if (!allow(`rsvp:${token}`, 12, 60 * 60 * 1000)) return jsonError('You have replied several times in a row. Please wait a little and try again.', 429);
  const body = schema.safeParse(await readJson(req));
  if (!body.success) return jsonError('Please choose Yes, Maybe or No');
  const { status, note } = body.data;
  recordRsvp(inv.guest, status, { pax: status === 'no' ? null : body.data.pax, note: note || null, via: 'web' });
  return NextResponse.json({ ok: true });
}
