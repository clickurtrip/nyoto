import { NextResponse } from 'next/server';
import { z } from 'zod';
import { eventGuard, jsonError, readJson } from '@/lib/api';
import { staleCount, startGeneration } from '@/lib/imaging/store';
import { getDesign } from '@/lib/imaging/designs';
import { db } from '@/lib/db';
import { events } from '@/lib/schema';
import { eq } from 'drizzle-orm';

export const runtime = 'nodejs';

function status(eventId: string) {
  const e = db.select().from(events).where(eq(events.id, eventId)).get()!;
  return { status: e.genStatus, done: e.genDone, total: e.genTotal, error: e.genError, stale: staleCount(eventId) };
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  return NextResponse.json(status(g.event.id));
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const body = z.object({ mode: z.enum(['all', 'stale']).default('stale') }).safeParse((await readJson(req)) ?? {});
  if (!body.success) return jsonError('Choose which invitations to make');
  if (!getDesign(g.event.id)) return jsonError('Choose a card design first');
  const started = startGeneration(g.event.id, body.data.mode);
  if (!started && g.event.genStatus !== 'running') {
    // nothing to do or no guests
    return NextResponse.json(status(g.event.id));
  }
  return NextResponse.json(status(g.event.id));
}
