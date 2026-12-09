import { NextResponse } from 'next/server';
import { z } from 'zod';
import { eventGuard, jsonError, readJson } from '@/lib/api';
import { normalizePhone } from '@/lib/phone';
import { allow } from '@/lib/rate-limit';
import { sendTest } from '@/lib/wa-send';
import { waReady } from '@/lib/whatsapp';

export const runtime = 'nodejs';

/** Sends one real-looking invitation to a number you choose, to try the template before sending to everyone. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  if (!g.session.org.featWa) return jsonError('Automatic WhatsApp sending is not switched on for your account.', 403);
  if (!waReady()) return jsonError('WhatsApp is not connected yet', 409);
  const body = z.object({ phone: z.string().min(8).max(20) }).safeParse(await readJson(req));
  const ph = body.success ? normalizePhone(body.data.phone) : null;
  if (!ph || !ph.ok) return jsonError('Enter a valid WhatsApp number');
  if (!allow(`watest:${g.event.id}`, 10, 60 * 60 * 1000)) return jsonError('That is enough test messages for now. Try again in an hour.', 429);
  try {
    await sendTest(g.event, ph.phone);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return jsonError((e as Error).message, 502);
  }
}
