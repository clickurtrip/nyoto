import { NextResponse } from 'next/server';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { guests } from '@/lib/schema';
import { eventGuard, jsonError, readJson } from '@/lib/api';

export const runtime = 'nodejs';

/** Records that invitations were sent (or un-sends a mistake). WhatsApp itself is opened by the browser. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  if (g.event.status !== 'active') return jsonError('Activate this event before sending invitations', 409);
  const body = z.object({ ids: z.array(z.string()).min(1).max(1000), status: z.enum(['sent', 'pending']) }).safeParse(await readJson(req));
  if (!body.success) return jsonError('Choose which guests to update');
  const now = Date.now();
  db.transaction((tx) => {
    for (let i = 0; i < body.data.ids.length; i += 400) {
      const chunk = body.data.ids.slice(i, i + 400);
      const where = and(eq(guests.eventId, g.event.id), inArray(guests.id, chunk));
      if (body.data.status === 'sent') {
        tx.update(guests).set({ sendStatus: 'sent', sentAt: now, sentVia: 'link', sendCount: sql`${guests.sendCount} + 1` }).where(where).run();
      } else {
        tx.update(guests).set({ sendStatus: 'pending', sentAt: null, sentVia: null }).where(where).run();
      }
    }
  });
  return NextResponse.json({ ok: true, at: now });
}
