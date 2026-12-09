import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { events } from '@/lib/schema';
import { eventGuard, jsonError, readJson } from '@/lib/api';

export const runtime = 'nodejs';

const schema = z.object({
  collectId: z.boolean().optional(),
  collectTicket: z.boolean().optional(),
  collectPhoto: z.boolean().optional(),
  /** adds the WhatsApp reply line to the invitation message */
  addRsvpLine: z.boolean().optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const body = schema.safeParse(await readJson(req));
  if (!body.success) return jsonError('Those settings are not valid');
  const { addRsvpLine, ...flags } = body.data;
  if (!g.session.org.featCollect && Object.values(flags).some(Boolean)) return jsonError('Collecting guest documents is not switched on for your account.', 403);
  const set: Partial<typeof events.$inferInsert> = { ...flags };
  if (addRsvpLine && !g.event.messageTemplate.includes('{rsvp}')) {
    set.messageTemplate = `${g.event.messageTemplate.trimEnd()}\n\nTap to reply on WhatsApp:\n{rsvp}`.slice(0, 2000);
  }
  if (Object.keys(set).length) db.update(events).set(set).where(eq(events.id, g.event.id)).run();
  return NextResponse.json({ ok: true });
}
