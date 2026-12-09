import { NextResponse } from 'next/server';
import { z } from 'zod';
import { eventGuard, jsonError, readJson } from '@/lib/api';
import { applyBuiltinDesign } from '@/lib/imaging/designs';
import { getTemplate } from '@/lib/imaging/templates';

export const runtime = 'nodejs';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const body = z.object({ key: z.string() }).safeParse(await readJson(req));
  if (!body.success || !getTemplate(body.data.key)) return jsonError('Pick one of the designs');
  const d = await applyBuiltinDesign(g.event.id, body.data.key);
  return NextResponse.json({ rev: d.rev });
}
