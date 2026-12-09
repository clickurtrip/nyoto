import { NextResponse } from 'next/server';
import { renderCard } from '@/lib/imaging/render';
import { CARD_H, CARD_W, ensureTemplateBg, getTemplate } from '@/lib/imaging/templates';
import { allow } from '@/lib/rate-limit';

export const runtime = 'nodejs';

const EVENT = {
  coupleNames: 'Priya & Rahul',
  hostLine: 'With blessings of the Mehta and Sharma families',
  eventDate: '2027-01-01',
  venueName: 'The Grand Palace Banquets',
  venueCity: 'Mumbai',
  title: 'Priya weds Rahul',
};
const cache = new Map<string, Buffer>();

/** Public demo for the landing page: renders a sample card for any typed name. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  if (!allow(`demo:${ip}`, 40, 60_000)) return new NextResponse('Too many requests', { status: 429 });
  const name = (u.searchParams.get('name') || 'Anil & Sunita Sharma').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) || 'Guest';
  const pax = Math.min(20, Math.max(1, parseInt(u.searchParams.get('pax') || '2', 10) || 2));
  const key = ['royal', 'ivory', 'emerald', 'rani'].includes(u.searchParams.get('t') || '') ? u.searchParams.get('t')! : 'royal';
  const ck = `${key}|${pax}|${name}`;
  let buf = cache.get(ck);
  if (!buf) {
    const t = getTemplate(key)!;
    const bg = await ensureTemplateBg(key);
    buf = await renderCard({ bgFile: bg, width: CARD_W, height: CARD_H, layers: JSON.stringify(t.layers()) }, EVENT, { name, pax, groupName: null }, { maxWidth: 560, quality: 78 });
    if (cache.size > 200) cache.clear();
    cache.set(ck, buf);
  }
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' } });
}
