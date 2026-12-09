import fs from 'node:fs/promises';
import { eq } from 'drizzle-orm';
import { db, filePath } from './db';
import { guests, views, type Guest } from './schema';
import { newToken } from './ids';
import { purgeGuests } from './guest-files';
import { cardRel, ogRel } from './imaging/store';

/**
 * Removes a guest's personal information at their own request: name, number, notes, reply, uploaded files, travel
 * details, the made card image and the open history. The invitation link stops working. The row stays so the
 * host's counts do not silently change.
 */
export async function forgetGuest(g: Guest): Promise<void> {
  await purgeGuests([g.id]);
  await fs.rm(filePath(cardRel(g.eventId, g.token)), { force: true }).catch(() => {});
  await fs.rm(filePath(ogRel(g.eventId, g.token)), { force: true }).catch(() => {});
  db.delete(views).where(eq(views.guestId, g.id)).run();
  db.update(guests).set({
    name: 'Removed guest', phone: null, waFrom: null, waState: null, notes: null, groupName: null, address: null, tableNo: null,
    rsvpNote: null, rsvpStatus: 'pending', rsvpPax: null, rsvpAt: null, rsvpVia: null,
    docsConsentAt: null, videoPlayAt: null, videoEndAt: null, openedAt: null, lastOpenedAt: null, openCount: 0, imageRev: 0,
    token: newToken(),
  }).where(eq(guests.id, g.id)).run();
}
