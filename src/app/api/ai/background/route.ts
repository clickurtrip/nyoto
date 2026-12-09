import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { AI_STYLES, aiEnabled, buildPrompt, generateBackgrounds, saveAiTemp } from '@/lib/ai-image';
import { getNumber } from '@/lib/settings';
import { allow } from '@/lib/rate-limit';
import { jsonError, readJson } from '@/lib/api';

export const runtime = 'nodejs';
export const maxDuration = 180;

const schema = z.object({
  prompt: z.string().trim().max(2000).optional(),
  style: z.string().refine((s) => AI_STYLES.some((x) => x.key === s)).optional(),
  tone: z.enum(['auto', 'light', 'dark']).default('auto'),
  colors: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
  keepCentreClear: z.boolean().default(true),
  mode: z.enum(['artwork', 'complete']).default('artwork'),
  count: z.number().int().min(1).max(4).default(2),
  quality: z.enum(['low', 'medium', 'high']).default('medium'),
});

/** Makes background pictures from the person's own description (or a style starter). */
export async function POST(req: Request) {
  const s = await getSession(req);
  if (!s) return jsonError('Log in again to continue', 401);
  if (!s.org.featAi) return jsonError('AI cards are not switched on for your account. Ask the person who gave you this login to enable them.', 403);
  if (!aiEnabled()) return jsonError('AI cards are not switched on yet. The OpenAI key is not saved yet. Add it under Admin, Settings, AI pictures.', 503);
  const body = schema.safeParse(await readJson(req));
  if (!body.success) return jsonError('Describe the card you want, or choose a style');
  const d = body.data;
  if (!d.prompt && !d.style && !d.colors && !d.notes) return jsonError('Describe the card you want, or choose a style');
  // Only a spending guard: each call costs real money on the OpenAI account.
  if (!allow(`ai:${s.user.id}`, getNumber('ai.per_hour') || 40, 60 * 60 * 1000)) return jsonError('That is a lot of pictures in an hour. Please wait a little and try again.', 429);
  try {
    const bufs = await generateBackgrounds(buildPrompt(d), d.count, d.quality);
    const images = [];
    for (const b of bufs) {
      const id = await saveAiTemp(s.user.id, b);
      images.push({ id, url: `/api/ai/tmp/${id}` });
    }
    return NextResponse.json({ images });
  } catch (e) {
    return jsonError((e as Error).message, 502);
  }
}
