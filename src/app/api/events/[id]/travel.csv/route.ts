import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { guestTravel, guests } from '@/lib/schema';
import { eventGuard } from '@/lib/api';
import { formatPhone } from '@/lib/phone';

export const runtime = 'nodejs';

const cell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // stop spreadsheet formulas
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Arrival list for pick-ups, sorted by arrival time. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const gs = new Map(db.select().from(guests).where(eq(guests.eventId, g.event.id)).all().map((x) => [x.id, x]));
  const rows = db.select().from(guestTravel).where(eq(guestTravel.eventId, g.event.id)).all().sort((a, b) => (a.arrivalAt || '9999').localeCompare(b.arrivalAt || '9999'));
  const lines = [['Guest', 'Phone', 'People coming', 'Mode', 'From', 'Arrival (date time)', 'Flight / train', 'Note'].join(',')];
  for (const t of rows) {
    const x = gs.get(t.guestId);
    if (!x) continue;
    lines.push([x.name, formatPhone(x.phone).replace(/^\+/, ''), x.rsvpPax ?? (x.family ? '' : x.pax), t.mode, t.fromCity, (t.arrivalAt || '').replace('T', ' '), t.number, t.note].map(cell).join(','));
  }
  return new Response('﻿' + lines.join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="arrivals.csv"', 'Cache-Control': 'private, no-store' } });
}
