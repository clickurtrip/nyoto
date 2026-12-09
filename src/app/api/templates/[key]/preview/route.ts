import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { filePath } from '@/lib/db';
import { CARD_H, CARD_W, ensureTemplateBg, getTemplate, templateBgRel } from '@/lib/imaging/templates';
import { renderCard } from '@/lib/imaging/render';
import { SAMPLE_GUEST } from '@/lib/tokens';

export const runtime = 'nodejs';

const SAMPLE_EVENT = {
  coupleNames: 'Priya & Rahul',
  hostLine: 'With blessings of Mr. & Mrs. Mehta and Mr. & Mrs. Sharma',
  eventDate: '2027-01-01',
  venueName: 'The Grand Palace Banquets',
  venueCity: 'Mumbai',
  title: 'Priya weds Rahul',
};

export async function GET(_req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  const t = getTemplate(key);
  if (!t) return NextResponse.json({ error: 'Unknown template' }, { status: 404 });
  const rel = `_templates/preview-${path.basename(templateBgRel(key), '.png')}.jpg`;
  const full = filePath(rel);
  let buf: Buffer;
  try {
    buf = await fs.readFile(full);
  } catch {
    const bg = await ensureTemplateBg(key);
    buf = await renderCard({ bgFile: bg, width: CARD_W, height: CARD_H, layers: JSON.stringify(t.layers()) }, SAMPLE_EVENT, SAMPLE_GUEST, { maxWidth: 640, quality: 80 });
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, buf);
  }
  return new NextResponse(new Uint8Array(buf), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400, immutable' },
  });
}
