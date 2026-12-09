import { NextResponse } from 'next/server';
import { eventGuard, jsonError, readJson } from '@/lib/api';
import { allow } from '@/lib/rate-limit';
import { cleanOptions } from '@/lib/labels/options';
import { LayoutError, layoutFor } from '@/lib/labels/presets';
import { MAX_LABELS, planPages, renderPage, resolveColor, selectItems } from '@/lib/labels/render';
import { getNumber } from '@/lib/settings';
import { labelsUnlocked } from '@/lib/labels/access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** One sheet as a picture, for the on-screen preview. Same layout as the PDF, lower resolution. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  if (!allow(`lblp:${g.session.user.id}`, 240, 10 * 60 * 1000)) return jsonError('Too many previews in a row. Please wait a minute.', 429);
  const body = await readJson<{ options?: unknown; page?: number }>(req);
  const opts = cleanOptions(body?.options);
  try {
    const layout = layoutFor(opts);
    const items = selectItems(g.event.id, opts);
    const { pages } = planPages(layout, opts, items.length);
    const page = Math.min(Math.max(0, Math.floor(Number(body?.page) || 0)), pages - 1);
    const unlocked = labelsUnlocked(g.session);
    const png = await renderPage({ event: g.event, opts, items, layout, color: resolveColor(opts, g.event.id) }, page, { dpi: 90, watermark: !unlocked && page >= getNumber('labels.free_pages') });
    return new NextResponse(new Uint8Array(png), {
      headers: {
        'content-type': 'image/png',
        'cache-control': 'no-store',
        'x-label-pages': String(pages),
        'x-label-count': String(items.length),
        'x-label-per-page': String(layout.perPage),
        'x-label-page': String(page),
        'x-label-over': String(items.length > MAX_LABELS ? 1 : 0),
      },
    });
  } catch (e) {
    if (e instanceof LayoutError) return jsonError(e.message, 400);
    throw e;
  }
}
