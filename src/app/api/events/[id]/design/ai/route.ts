import { NextResponse } from 'next/server';
import { z } from 'zod';
import { eventGuard, jsonError, readJson } from '@/lib/api';
import { readAiTemp } from '@/lib/ai-image';
import { applyAiBackground } from '@/lib/imaging/designs';

export const runtime = 'nodejs';

const schema = z.object({ imageId: z.string().regex(/^[a-z0-9]{16}$/), tone: z.enum(['auto', 'light', 'dark']).default('auto'), panel: z.boolean().default(true), mode: z.enum(['background', 'complete']).default('background') });

/** Uses a generated picture (made via /api/ai/background) as this event's card. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  if (!g.session.org.featAi) return jsonError('AI cards are not switched on for your account.', 403);
  const body = schema.safeParse(await readJson(req));
  if (!body.success) return jsonError('Choose one of the pictures');
  const buf = await readAiTemp(g.session.user.id, body.data.imageId);
  if (!buf) return jsonError('That picture has expired. Make a new set.', 404);
  const d = await applyAiBackground(g.event.id, buf, body.data.tone, body.data.panel, body.data.mode);
  return NextResponse.json({ rev: d.rev });
}
