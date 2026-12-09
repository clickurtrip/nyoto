import { NextResponse } from 'next/server';
import { eventGuard, jsonError } from '@/lib/api';
import { readPhoto, removePhoto } from '@/lib/gallery';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string; pid: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { id, pid } = await ctx.params;
  const g = await eventGuard(Promise.resolve({ id }), req);
  if (g.err) return g.err;
  const buf = await readPhoto(g.event.id, pid);
  if (!buf) return jsonError('Photo not found', 404);
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff' } });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const { id, pid } = await ctx.params;
  const g = await eventGuard(Promise.resolve({ id }), req);
  if (g.err) return g.err;
  if (!(await removePhoto(g.event.id, pid))) return jsonError('Photo not found', 404);
  return NextResponse.json({ ok: true });
}
