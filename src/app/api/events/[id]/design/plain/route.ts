import { NextResponse } from 'next/server';
import { z } from 'zod';
import { eventGuard, jsonError, readJson } from '@/lib/api';
import { applyPlainBackground, PLAIN_COLOR_RE } from '@/lib/imaging/designs';

export const runtime = 'nodejs';

/** Switches the card to a plain colour with the usual details filled in. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const body = z.object({ color: z.string().regex(PLAIN_COLOR_RE) }).safeParse(await readJson(req));
  if (!body.success) return jsonError('Choose a colour');
  const d = await applyPlainBackground(g.event.id, body.data.color);
  return NextResponse.json({ rev: d.rev });
}
