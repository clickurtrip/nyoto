import { eq, sql } from 'drizzle-orm';
import { db } from './db';
import { guests, views } from './schema';

// Robots that fetch a link to build the preview card, or to scan it for safety. They are not the guest.
const ROBOT = /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|facebot|whatsapp\/|telegram|discord|slackbot|skypeuripreview|curl|wget|python|java\/|go-http|okhttp|headless|lighthouse|pingdom|uptime|monitor|embedly|preview(?:bot|er)/i;

/**
 * Was this request a person opening the link? A browser tells us when a person followed a link
 * (Sec-Fetch-Dest: document). Robots almost never send that, so it is the strongest signal.
 * Older phones do not send it, so then we go by the browser name instead.
 */
export function isPerson(h: { get(name: string): string | null }): boolean {
  const ua = h.get('user-agent') || '';
  if (!ua) return false;
  if (h.get('sec-fetch-dest') === 'document') return true;
  if (ROBOT.test(ua)) return false;
  if (h.get('sec-fetch-dest')) return false; // image, iframe, empty and so on: not a person opening the page
  return /mozilla|safari|chrome|firefox|opera|samsung|uc ?browser|miui|vivo|oppo|huawei|dalvik|cfnetwork/i.test(ua);
}

/** A call from the page's own script. Robots do not run scripts, so only the robot names need ruling out. */
export const isBrowserCall = (ua: string | null) => !!ua && !ROBOT.test(ua);

/** Records one open. Two reports within 20 seconds (the page and the browser's own call) count once. */
export function recordOpen(guestId: string, ua: string | null): boolean {
  const g = db.select({ at: guests.lastOpenedAt, first: guests.openedAt }).from(guests).where(eq(guests.id, guestId)).get();
  if (!g) return false;
  const now = Date.now();
  if (g.at && now - g.at < 20_000) return false;
  db.update(guests)
    .set({ openedAt: g.first ?? now, lastOpenedAt: now, openCount: sql`${guests.openCount} + 1` })
    .where(eq(guests.id, guestId))
    .run();
  db.insert(views).values({ guestId, at: now, ua: ua?.slice(0, 200) ?? null }).run();
  return true;
}
