import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { guestTravel } from '@/lib/schema';
import { allow } from '@/lib/rate-limit';
import { loadInvite } from '@/lib/public';
import { jsonError, readJson } from '@/lib/api';

export const runtime = 'nodejs';

const t = (n: number) => z.string().trim().max(n).optional();
const schema = z.object({
  mode: z.enum(['flight', 'train', 'bus', 'car', 'other', '']).optional(),
  fromCity: t(80),
  arrivalAt: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/).or(z.literal('')).optional(),
  number: t(40),
  note: t(300),
});

/** The guest tells us how and when they are arriving. */
export async function PUT(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const inv = loadInvite(token);
  if (!inv) return jsonError('This invitation link is not valid', 404);
  if (!inv.event.collectTicket) return jsonError('Travel details are not being collected for this event');
  if (!allow(`trv:${token}`, 30, 60 * 60 * 1000)) return jsonError('Please wait a little and try again.', 429);
  const body = schema.safeParse(await readJson(req));
  if (!body.success) return jsonError('Please check the travel details');
  const d = body.data;
  const row = { mode: d.mode || null, fromCity: d.fromCity || null, arrivalAt: d.arrivalAt || null, number: d.number || null, note: d.note || null, updatedAt: Date.now() };
  const prev = db.select().from(guestTravel).where(eq(guestTravel.guestId, inv.guest.id)).get();
  if (prev) db.update(guestTravel).set(row).where(eq(guestTravel.guestId, inv.guest.id)).run();
  else db.insert(guestTravel).values({ guestId: inv.guest.id, eventId: inv.event.id, ...row }).run();
  return NextResponse.json({ ok: true });
}
