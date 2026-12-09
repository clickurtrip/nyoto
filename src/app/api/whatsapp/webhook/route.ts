import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { guests } from '@/lib/schema';
import { friendlyWaError, verifyChallenge, verifySignature } from '@/lib/whatsapp';
import { handleMessage, type WaMessage } from '@/lib/wa-flow';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Meta calls this once to check the webhook. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const ok = verifyChallenge(q.get('hub.mode'), q.get('hub.verify_token'), q.get('hub.challenge'));
  return ok ? new NextResponse(ok, { status: 200, headers: { 'Content-Type': 'text/plain' } }) : new NextResponse('Forbidden', { status: 403 });
}

type Status = { id?: string; status?: string; timestamp?: string; errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[] };
type Payload = { entry?: { changes?: { value?: { messages?: WaMessage[]; statuses?: Status[] } }[] }[] };

/** Delivery and read receipts for invitations we sent through the API. */
function applyStatus(s: Status) {
  if (!s.id) return;
  const at = s.timestamp ? Number(s.timestamp) * 1000 : Date.now();
  const g = db.select().from(guests).where(eq(guests.waMsgId, s.id)).get();
  if (!g) return;
  if (s.status === 'delivered') db.update(guests).set({ deliveredAt: g.deliveredAt ?? at }).where(eq(guests.id, g.id)).run();
  else if (s.status === 'read') db.update(guests).set({ deliveredAt: g.deliveredAt ?? at, readAt: g.readAt ?? at }).where(eq(guests.id, g.id)).run();
  else if (s.status === 'failed') {
    const e = s.errors?.[0];
    db.update(guests).set({ sendStatus: 'failed', sendError: friendlyWaError(e?.code ?? 0, e?.error_data?.details || e?.message || e?.title || 'Delivery failed').slice(0, 300) }).where(eq(guests.id, g.id)).run();
  }
}

/** Guests' replies and files arrive here. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get('x-hub-signature-256'))) return new NextResponse('Bad signature', { status: 401 });
  let body: Payload;
  try {
    body = JSON.parse(raw) as Payload;
  } catch {
    return new NextResponse('Bad request', { status: 400 });
  }
  const values = (body.entry ?? []).flatMap((e) => (e.changes ?? []).map((c) => c.value ?? {}));
  for (const v of values) for (const st of v.statuses ?? []) applyStatus(st);
  const msgs = values.flatMap((v) => v.messages ?? []);
  for (const m of msgs) {
    if (m && typeof m.id === 'string' && typeof m.from === 'string') await handleMessage(m);
  }
  return NextResponse.json({ ok: true });
}
