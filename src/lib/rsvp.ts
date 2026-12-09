import { eq } from 'drizzle-orm';
import { db } from './db';
import { guests, type Guest } from './schema';
import { notifyReply } from './notify';

/** Whether this guest is asked "Will you join us?": their own setting wins, otherwise the event's. */
export const rsvpAsked = (event: { rsvpEnabled: boolean }, guest: { rsvpMode: 'on' | 'off' | null }) =>
  guest.rsvpMode === 'on' ? true : guest.rsvpMode === 'off' ? false : event.rsvpEnabled;

export type RsvpStatus = 'yes' | 'no' | 'maybe';

/** The most people a guest can bring: the number on the card, or any size for "With Family". */
export const maxPaxFor = (g: Pick<Guest, 'family' | 'pax'>) => (g.family ? 50 : Math.max(1, g.pax));

/** Saves a reply (from the invitation page or from WhatsApp). */
export function recordRsvp(g: Guest, status: RsvpStatus, o: { pax?: number | null; note?: string | null; via: 'web' | 'whatsapp' }): { pax: number | null } {
  const limit = maxPaxFor(g);
  const pax = status === 'no' ? null : Math.min(limit, Math.max(1, Math.round(o.pax ?? (g.family ? 1 : g.pax))));
  db.update(guests)
    .set({ rsvpStatus: status, rsvpPax: pax, rsvpNote: o.note === undefined ? g.rsvpNote : o.note || null, rsvpAt: Date.now(), rsvpVia: o.via })
    .where(eq(guests.id, g.id))
    .run();
  notifyReply(g, status, pax);
  return { pax };
}
