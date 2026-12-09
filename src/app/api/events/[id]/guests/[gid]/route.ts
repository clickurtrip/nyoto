import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { guests } from '@/lib/schema';
import { normalizePhone } from '@/lib/phone';
import { eventGuard, jsonError, readJson } from '@/lib/api';

export const runtime = 'nodejs';

const patchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().max(40).nullish(),
  pax: z.number().int().min(1).max(50).optional(),
  family: z.boolean().optional(),
  group: z.string().max(60).nullish(),
  notes: z.string().max(300).nullish(),
  address: z.string().max(300).nullish(),
  table: z.string().max(40).nullish(),
  rsvp: z.enum(['default', 'on', 'off']).optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string; gid: string }> }) {
  const { gid } = await ctx.params;
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const body = patchSchema.safeParse(await readJson(req));
  if (!body.success) return jsonError('Those details are not valid');
  const cur = db.select().from(guests).where(and(eq(guests.id, gid), eq(guests.eventId, g.event.id))).get();
  if (!cur) return jsonError('Guest not found', 404);
  const b = body.data;
  const set: Partial<typeof guests.$inferInsert> = {};
  if (b.name !== undefined && b.name !== cur.name) set.name = b.name;
  if (b.pax !== undefined && b.pax !== cur.pax) set.pax = b.pax;
  if (b.family !== undefined && b.family !== cur.family) set.family = b.family;
  if (b.group !== undefined) {
    const v = b.group?.trim() || null;
    if (v !== cur.groupName) set.groupName = v;
  }
  if (b.rsvp !== undefined) set.rsvpMode = b.rsvp === 'default' ? null : b.rsvp;
  if (b.address !== undefined) set.address = b.address?.replace(/[ \t]+/g, ' ').trim() || null;
  if (b.table !== undefined) set.tableNo = b.table?.trim() || null;
  if (b.notes !== undefined) set.notes = b.notes?.trim() || null;
  if (b.phone !== undefined) {
    if (!b.phone || !b.phone.trim()) set.phone = null;
    else {
      const p = normalizePhone(b.phone);
      if (!p.ok) return jsonError(`That phone number does not look right: ${p.reason}`);
      set.phone = p.phone;
    }
  }
  // Name, family size and group appear on the card, so the image must be made again.
  if (set.name !== undefined || set.pax !== undefined || set.family !== undefined || set.groupName !== undefined) set.imageRev = 0;
  if (Object.keys(set).length) db.update(guests).set(set).where(eq(guests.id, gid)).run();
  return NextResponse.json({ ok: true });
}
