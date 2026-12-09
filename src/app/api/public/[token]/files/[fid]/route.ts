import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { guestFiles } from '@/lib/schema';
import { loadInvite } from '@/lib/public';
import { jsonError } from '@/lib/api';
import { readGuestFile, removeGuestFile } from '@/lib/guest-files';

export const runtime = 'nodejs';

async function own(params: Promise<{ token: string; fid: string }>) {
  const { token, fid } = await params;
  const inv = loadInvite(token);
  const row = inv ? db.select().from(guestFiles).where(eq(guestFiles.id, fid)).get() : undefined;
  return inv && row && row.guestId === inv.guest.id ? row : null;
}

/** The guest sees their own upload (never cached). */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string; fid: string }> }) {
  const row = await own(ctx.params);
  if (!row) return jsonError('Not found', 404);
  const buf = await readGuestFile(row);
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': row.mime, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
}

/** The guest removes their own upload. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ token: string; fid: string }> }) {
  const row = await own(ctx.params);
  if (!row) return jsonError('Not found', 404);
  await removeGuestFile(row.id);
  return NextResponse.json({ ok: true });
}
