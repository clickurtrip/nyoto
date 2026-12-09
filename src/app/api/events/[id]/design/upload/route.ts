import { NextResponse } from 'next/server';
import { eventGuard, jsonError } from '@/lib/api';
import { applyUploadedBackground } from '@/lib/imaging/designs';

export const runtime = 'nodejs';
const MAX = 12 * 1024 * 1024;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError('Choose an image to upload');
  }
  const file = form.get('file');
  if (!(file instanceof File)) return jsonError('Choose an image to upload');
  if (file.size > MAX) return jsonError('That image is larger than 12 MB. Export it again at a smaller size.');
  try {
    const d = await applyUploadedBackground(g.event.id, Buffer.from(await file.arrayBuffer()), form.get('mode') === 'background' ? 'background' : 'complete', form.get('panel') === '1');
    return NextResponse.json({ rev: d.rev, width: d.width, height: d.height });
  } catch (e) {
    return jsonError((e as Error).message);
  }
}
