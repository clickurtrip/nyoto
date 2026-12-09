import { eq } from 'drizzle-orm';
import { db } from './db';
import { designs, events, guests, orgs, type EventRow, type Guest, type Org } from './schema';

export type PublicInvite = { guest: Guest; event: EventRow; org: Org };

export function loadInvite(token: string): PublicInvite | null {
  if (!/^[a-z0-9]{8,20}$/.test(token)) return null;
  const guest = db.select().from(guests).where(eq(guests.token, token)).get();
  if (!guest) return null;
  const event = db.select().from(events).where(eq(events.id, guest.eventId)).get();
  if (!event || event.status !== 'active') return null;
  const org = db.select().from(orgs).where(eq(orgs.id, event.orgId)).get();
  if (!org) return null;
  return { guest, event, org };
}

export function designRev(eventId: string): number {
  return db.select({ rev: designs.rev }).from(designs).where(eq(designs.eventId, eventId)).get()?.rev ?? 0;
}

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|facebot|whatsapp|telegram|discord|slack|skype|preview|embed|curl|wget|python|java\/|go-http|okhttp|headless|lighthouse|pingdom|uptime|monitor|fetch/i;
export const looksLikeBot = (ua: string | null | undefined) => !ua || BOT.test(ua);

export function mapsLink(event: Pick<EventRow, 'mapUrl' | 'venueName' | 'venueCity'>, override?: string): string | null {
  if (override && /^https?:\/\//i.test(override)) return override;
  if (event.mapUrl && /^https?:\/\//i.test(event.mapUrl)) return event.mapUrl;
  const q = [event.venueName, event.venueCity].filter(Boolean).join(' ');
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
}
