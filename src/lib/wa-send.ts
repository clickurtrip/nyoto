import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from './db';
import { events, guests, type EventRow, type Guest } from './schema';
import { APP_URL } from './config';
import { dateLong } from './format';
import { getGuestImage } from './imaging/store';
import { WaError, sendInviteTemplate, waReady, type InviteVars } from './whatsapp';

export type SendJob = { running: boolean; total: number; done: number; failed: number; startedAt: number; finishedAt: number | null; error: string | null };
const jobs = new Map<string, SendJob>();
export const jobFor = (eventId: string): SendJob | null => jobs.get(eventId) ?? null;

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function inviteVars(e: EventRow, g: Pick<Guest, 'name'>): InviteVars {
  const host = (e.hostLine || '').replace(/^\s*(with\s+)?(the\s+)?blessings\s+of\s+/i, '').trim();
  return {
    name: g.name,
    host: cap(host || 'our family'),
    couple: e.coupleNames,
    date: e.eventDate ? dateLong(e.eventDate) : 'the wedding day',
    venue: [e.venueName, e.venueCity].filter(Boolean).join(', ') || 'the venue',
  };
}

/** Guests who still need the invitation: have a phone number and have not been sent one (or the send failed). */
export function pendingGuests(eventId: string): Guest[] {
  return db.select().from(guests).where(eq(guests.eventId, eventId)).all().filter((g) => !!g.phone && g.sendStatus !== 'sent');
}

async function sendOne(e: EventRow, g: Guest): Promise<string> {
  await getGuestImage(e, g, 'card'); // make sure the card exists before Meta asks for it
  return sendInviteTemplate({ to: g.phone!, imageUrl: `${APP_URL}/i/${g.token}/card.jpg`, guestId: g.id, token: g.token, vars: inviteVars(e, g) });
}

/** Sends one invitation to a test number using a real guest's card. Marks nobody as sent. */
export async function sendTest(e: EventRow, to: string): Promise<void> {
  const g = db.select().from(guests).where(eq(guests.eventId, e.id)).all().find((x) => !!x.phone) ?? db.select().from(guests).where(eq(guests.eventId, e.id)).get();
  if (!g) throw new Error('Add at least one guest first, so there is a card to send.');
  await getGuestImage(e, g, 'card');
  await sendInviteTemplate({ to, imageUrl: `${APP_URL}/i/${g.token}/card.jpg`, guestId: g.id, token: g.token, vars: inviteVars(e, g) });
}

/** Starts sending in the background. Safe to press again: only guests not yet sent are included. */
export function startSend(eventId: string, ids?: string[]): { ok: true; job: SendJob } | { ok: false; reason: string } {
  if (!waReady()) return { ok: false, reason: 'WhatsApp is not connected yet' };
  const cur = jobs.get(eventId);
  if (cur?.running) return { ok: false, reason: 'Sending is already in progress' };
  const e = db.select().from(events).where(eq(events.id, eventId)).get();
  if (!e || e.status !== 'active') return { ok: false, reason: 'Activate this event before sending' };
  let list = pendingGuests(eventId);
  if (ids?.length) {
    const want = new Set(ids);
    list = db.select().from(guests).where(and(eq(guests.eventId, eventId), inArray(guests.id, ids.slice(0, 2000)))).all().filter((g) => want.has(g.id) && !!g.phone);
  }
  if (!list.length) return { ok: false, reason: 'Nobody is waiting for an invitation' };
  const job: SendJob = { running: true, total: list.length, done: 0, failed: 0, startedAt: Date.now(), finishedAt: null, error: null };
  jobs.set(eventId, job);
  void (async () => {
    let next = 0;
    let abort = false;
    const worker = async () => {
      while (!abort) {
        const g = list[next++];
        if (!g) return;
        try {
          const wamid = await sendOne(e, g);
          db.update(guests).set({ sendStatus: 'sent', sentAt: Date.now(), sentVia: 'api', sendCount: sql`${guests.sendCount} + 1`, waMsgId: wamid || null, sendError: null }).where(eq(guests.id, g.id)).run();
          job.done++;
        } catch (err) {
          const msg = (err as Error).message || 'Could not send';
          db.update(guests).set({ sendStatus: 'failed', sendError: msg.slice(0, 300) }).where(eq(guests.id, g.id)).run();
          job.failed++;
          if (err instanceof WaError && err.fatal) { job.error = msg; abort = true; }
          if (err instanceof WaError && (err.code === 130429 || err.code === 131056)) await new Promise((r) => setTimeout(r, 4000));
        }
        await new Promise((r) => setTimeout(r, 150)); // about 25 messages a second at most
      }
    };
    try {
      await Promise.all([worker(), worker(), worker(), worker()]);
    } catch (err) {
      job.error = (err as Error).message;
    } finally {
      job.running = false;
      job.finishedAt = Date.now();
    }
  })();
  return { ok: true, job };
}
