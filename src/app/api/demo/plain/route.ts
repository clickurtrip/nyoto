import { NextResponse } from 'next/server';
import { aiLayers, ensurePlainBg, PLAIN_COLOR_RE } from '@/lib/imaging/designs';
import { renderCard } from '@/lib/imaging/render';
import { allow } from '@/lib/rate-limit';
import { getSession } from '@/lib/auth';

export const runtime = 'nodejs';

const SAMPLE_EVENT = {
  coupleNames: 'Priya & Rahul',
  hostLine: 'With blessings of the Mehta and Sharma families',
  eventDate: '2027-01-01',
  eventTime: '7:00 pm onwards',
  venueName: 'The Grand Palace Banquets',
  venueCity: 'Mumbai',
  title: 'Priya weds Rahul',
};

/** Live preview of a plain colour card for the card picker. */
export async function GET(req: Request) {
  const s = await getSession(req);
  if (!s) return new NextResponse('Unauthorized', { status: 401 });
  if (!allow(`plain:${s.user.id}`, 120, 60_000)) return new NextResponse('Too many requests', { status: 429 });
  const color = new URL(req.url).searchParams.get('color') || '';
  if (!PLAIN_COLOR_RE.test(color)) return new NextResponse('Bad colour', { status: 400 });
  const { rel, tone } = await ensurePlainBg(color);
  const buf = await renderCard({ bgFile: rel, width: 1200, height: 1800, layers: JSON.stringify(aiLayers(1200, 1800, tone)) }, SAMPLE_EVENT, { name: 'Mr. & Mrs. Anil Sharma', pax: 4, groupName: null }, { maxWidth: 520, quality: 78 });
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=600' } });
}
