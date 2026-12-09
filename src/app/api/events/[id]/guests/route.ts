import { purgeGuests } from '@/lib/guest-files';
import { NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { guests, views } from '@/lib/schema';
import { addGuests } from '@/lib/events';
import { eventGuard, jsonError, readJson } from '@/lib/api';

export const runtime = 'nodejs';

const itemSchema = z.object({
  name: z.string().max(200),
  phone: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? null : String(v))),
  pax: z.union([z.number(), z.string()]).nullish().transform((v) => (v == null || v === '' ? 1 : Number(v))),
  family: z.boolean().nullish(),
  group: z.string().max(100).nullish(),
  notes: z.string().max(300).nullish(),
  address: z.string().max(300).nullish(),
  table: z.string().max(40).nullish(),
});
const bodySchema = z.object({ guests: z.array(itemSchema).min(1).max(5000) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const body = bodySchema.safeParse(await readJson(req));
  if (!body.success) return jsonError('Send a list of guests, each with a name');
  const res = addGuests(g.event.id, g.event.guestCap, body.data.guests);
  return NextResponse.json(res);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const body = z.object({ ids: z.array(z.string()).min(1).max(5000) }).safeParse(await readJson(req));
  if (!body.success) return jsonError('Choose which guests to remove');
  const ids = body.data.ids;
  const mine = db.select({ id: guests.id }).from(guests).where(and(eq(guests.eventId, g.event.id), inArray(guests.id, ids.slice(0, 5000)))).all().map((r) => r.id);
  await purgeGuests(mine);
  db.transaction((tx) => {
    for (let i = 0; i < ids.length; i += 400) {
      const chunk = ids.slice(i, i + 400);
      const own = tx.select({ id: guests.id }).from(guests).where(and(eq(guests.eventId, g.event.id), inArray(guests.id, chunk))).all().map((r) => r.id);
      if (!own.length) continue;
      tx.delete(views).where(inArray(views.guestId, own)).run();
      tx.delete(guests).where(inArray(guests.id, own)).run();
    }
  });
  return NextResponse.json({ ok: true });
}
