import { NextResponse } from 'next/server';
import { loadInvite } from '@/lib/public';
import { parseCeremonies } from '@/lib/format';
import { APP_URL } from '@/lib/config';

export const runtime = 'nodejs';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const ymd = (s: string) => s.replace(/-/g, '');
function nextDay(s: string) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10).replace(/-/g, '');
}
// ICS lines must be folded at 75 octets; keep it simple and fold on characters.
const fold = (line: string) => (line.length <= 70 ? line : line.match(/.{1,70}/gu)!.join('\r\n '));

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const inv = loadInvite(token);
  if (!inv) return new NextResponse('Not found', { status: 404 });
  const { event: e } = inv;
  const items: { id: string; name: string; date: string; time: string; venue: string }[] = [];
  const cer = parseCeremonies(e.ceremonies).filter((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.date));
  for (const c of cer) items.push({ id: c.id, name: c.name, date: c.date, time: c.time, venue: c.venue || [e.venueName, e.venueCity].filter(Boolean).join(', ') });
  if (e.eventDate && !cer.some((c) => c.date === e.eventDate && /wedding|shaadi|vivah/i.test(c.name))) {
    items.unshift({ id: 'wedding', name: 'Wedding', date: e.eventDate, time: '', venue: [e.venueName, e.venueCity].filter(Boolean).join(', ') });
  }
  if (!items.length) return new NextResponse('No dates have been added yet', { status: 404 });
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nyoto//Invitation//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const it of items) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.id}-${it.id}@nyoto`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(it.date)}`,
      `DTEND;VALUE=DATE:${nextDay(it.date)}`,
      `SUMMARY:${esc(`${it.name}: ${e.coupleNames}`)}`,
      ...(it.venue ? [`LOCATION:${esc(it.venue)}`] : []),
      `DESCRIPTION:${esc(`${it.time ? `Time: ${it.time}\n` : ''}Your invitation: ${APP_URL}/i/${token}`)}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return new NextResponse(lines.map(fold).join('\r\n') + '\r\n', {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="wedding.ics"', 'X-Robots-Tag': 'noindex' },
  });
}
