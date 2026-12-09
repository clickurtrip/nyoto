import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from './db';
import { events, type EventRow } from './schema';
import { getSession, type Session } from './auth';

/** Loads an event only if the signed-in account may see it (owner org, or platform admin). */
export async function getEventFor(
  eventId: string,
  req?: Request,
): Promise<{ event: EventRow; session: Session } | null> {
  const session = await getSession(req);
  if (!session) return null;
  const event = db.select().from(events).where(eq(events.id, eventId)).get();
  if (!event) return null;
  if (event.orgId !== session.org.id && !session.isSuper) return null;
  return { event, session };
}
