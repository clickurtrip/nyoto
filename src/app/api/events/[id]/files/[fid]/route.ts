import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { guestFiles, guests } from '@/lib/schema';
import { eventGuard, jsonError } from '@/lib/api';
import { extOf, readGuestFile, removeGuestFile } from '@/lib/guest-files';

export const runtime = 'nodejs';

async function load(params: Promise<{ id: string; fid: string }>, req: Request) {
  const { id, fid } = await params;
  const g = await eventGuard(Promise.resolve({ id }), req);
  if (g.err) return { err: g.err } as const;
  const row = db.select().from(guestFiles).where(eq(guestFiles.id, fid)).get();
  if (!row || row.eventId !== g.event.id) return { err: jsonError('File not found', 404) } as const;
  return { row, err: null } as const;
}

/** Only signed-in people who own the event can open what guests sent. Never cached. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string; fid: string }> }) {
  const r = await load(ctx.params, req);
  if (r.err) return r.err;
  const buf = await readGuestFile(r.row);
  const dl = new URL(req.url).searchParams.get('dl') === '1';
  const guest = db.select({ name: guests.name }).from(guests).where(eq(guests.id, r.row.guestId)).get();
  const base = `${(guest?.name || 'guest').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')}-${r.row.kind}`;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      'Content-Type': r.row.mime,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `${dl ? 'attachment' : 'inline'}; filename="${base}.${extOf(r.row)}"`,
    },
  });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string; fid: string }> }) {
  const r = await load(ctx.params, req);
  if (r.err) return r.err;
  await removeGuestFile(r.row.id);
  return NextResponse.json({ ok: true });
}
