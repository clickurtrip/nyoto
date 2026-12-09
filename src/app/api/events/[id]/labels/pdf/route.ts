import { NextResponse } from 'next/server';
import { eventGuard, jsonError, readJson } from '@/lib/api';
import { allow } from '@/lib/rate-limit';
import { cleanOptions } from '@/lib/labels/options';
import { LayoutError, layoutFor } from '@/lib/labels/presets';
import { MAX_LABELS, buildPdf, resolveColor, selectItems } from '@/lib/labels/render';
import { getNumber } from '@/lib/settings';
import { labelsUnlocked } from '@/lib/labels/access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The printable PDF. The preview mark is drawn into the pages here on the server, so it cannot be switched off from the browser. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  if (!allow(`lblpdf:${g.session.user.id}`, 20, 10 * 60 * 1000)) return jsonError('Too many downloads in a row. Please wait a few minutes.', 429);
  const body = await readJson<{ options?: unknown }>(req);
  const opts = cleanOptions(body?.options);
  try {
    const layout = layoutFor(opts);
    const items = selectItems(g.event.id, opts);
    if (items.length === 0) return jsonError('There is nothing to print yet. Add guests first, or change who the labels are for.');
    if (items.length > MAX_LABELS) return jsonError(`That is ${items.length} labels. Please print up to ${MAX_LABELS} at a time, for example one group at a time.`);
    const pdf = await buildPdf({ event: g.event, opts, items, layout, color: resolveColor(opts, g.event.id) }, getNumber('labels.free_pages'), labelsUnlocked(g.session));
    const file = `${g.event.coupleNames.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'labels'}-${opts.kind}-labels.pdf`;
    return new NextResponse(new Uint8Array(pdf), {
      headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${file}"`, 'cache-control': 'no-store' },
    });
  } catch (e) {
    if (e instanceof LayoutError) return jsonError(e.message, 400);
    throw e;
  }
}
