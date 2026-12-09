import { NextResponse } from 'next/server';
import { z } from 'zod';
import { eventGuard, jsonError, readJson } from '@/lib/api';
import { db } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { guests } from '@/lib/schema';
import { jobFor, pendingGuests, startSend } from '@/lib/wa-send';
import { waReady } from '@/lib/whatsapp';

export const runtime = 'nodejs';

function status(eventId: string, allowed: boolean) {
  const all = db.select().from(guests).where(eq(guests.eventId, eventId)).all();
  return {
    ready: waReady() && allowed,
    pending: pendingGuests(eventId).length,
    sent: all.filter((g) => g.sendStatus === 'sent').length,
    failed: all.filter((g) => g.sendStatus === 'failed' && !!g.phone).length,
    failures: all.filter((g) => g.sendStatus === 'failed').slice(0, 15).map((g) => ({ id: g.id, name: g.name, error: g.sendError })),
    job: jobFor(eventId),
  };
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  return NextResponse.json(status(g.event.id, g.session.org.featWa));
}

/** Sends the invitation to everyone still waiting (or to the chosen guests) through the WhatsApp API. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  if (!g.session.org.featWa) return jsonError('Automatic WhatsApp sending is not switched on for your account.', 403);
  const body = z.object({ ids: z.array(z.string()).max(2000).optional() }).safeParse((await readJson(req)) ?? {});
  if (!body.success) return jsonError('Choose which guests to send to');
  const r = startSend(g.event.id, body.data.ids);
  if (!r.ok) return jsonError(r.reason, 409);
  return NextResponse.json(status(g.event.id, g.session.org.featWa));
}
