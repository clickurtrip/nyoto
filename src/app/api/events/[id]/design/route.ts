import { NextResponse } from 'next/server';
import { z } from 'zod';
import { eventGuard, jsonError, readJson } from '@/lib/api';
import { saveLayers } from '@/lib/imaging/designs';
import { FONT_KEYS } from '@/lib/imaging/fonts';
import type { Layer } from '@/lib/types';

export const runtime = 'nodejs';

const layerSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().max(60),
  text: z.string().max(400),
  x: z.number().min(-2000).max(8000),
  y: z.number().min(-2000).max(8000),
  w: z.number().min(10).max(8000),
  h: z.number().min(10).max(8000),
  align: z.enum(['left', 'center', 'right']),
  valign: z.enum(['top', 'middle', 'bottom']),
  font: z.enum(FONT_KEYS as [string, ...string[]]),
  size: z.number().min(8).max(500),
  weight: z.union([z.literal(400), z.literal(500), z.literal(600), z.literal(700)]),
  italic: z.boolean().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  opacity: z.number().min(5).max(100).optional(),
  letterSpacing: z.number().min(-5).max(60).optional(),
  lineGap: z.number().min(-30).max(120).optional(),
});

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const body = z.object({ layers: z.array(layerSchema).max(30) }).safeParse(await readJson(req));
  if (!body.success) return jsonError('Those design settings are not valid');
  try {
    const d = saveLayers(g.event.id, body.data.layers as Layer[]);
    return NextResponse.json({ rev: d.rev });
  } catch (e) {
    return jsonError((e as Error).message);
  }
}
