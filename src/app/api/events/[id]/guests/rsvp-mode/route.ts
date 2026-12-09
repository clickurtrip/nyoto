import { NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { guests } from '@/lib/schema';
import { eventGuard, jsonError, readJson } from '@/lib/api';

export const runtime = 'nodejs';

const schema = z.object({ ids: z.array(z.string()).min(1).max(2000), mode: z.enum(['default', 'on', 'off']) });

/** Shows or hides the reply question for several guests at once. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const body = schema.safeParse(await readJson(req));
  if (!body.success) return jsonError('Choose guests first');
  const mode = body.data.mode === 'default' ? null : body.data.mode;
  for (let i = 0; i < body.data.ids.length; i += 400) {
    db.update(guests).set({ rsvpMode: mode }).where(and(eq(guests.eventId, g.event.id), inArray(guests.id, body.data.ids.slice(i, i + 400)))).run();
  }
  return NextResponse.json({ ok: true });
}
