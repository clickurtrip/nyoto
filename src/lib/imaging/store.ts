import fs from 'node:fs/promises';
import path from 'node:path';
import { and, eq, lt } from 'drizzle-orm';
import { db, filePath } from '../db';
import { events, guests, type DesignRow, type EventRow, type Guest } from '../schema';
import { getDesign } from './designs';
import { renderCard, renderOg } from './render';

export const cardRel = (eventId: string, token: string) => `events/${eventId}/cards/${token}.jpg`;
export const ogRel = (eventId: string, token: string) => `events/${eventId}/cards/${token}-og.jpg`;

export async function generateForGuest(event: EventRow, design: DesignRow, guest: Guest) {
  const card = await renderCard(design, event, guest, { quality: 86 });
  const og = await renderOg(card);
  const cardPath = filePath(cardRel(event.id, guest.token));
  await fs.mkdir(path.dirname(cardPath), { recursive: true });
  await fs.writeFile(cardPath, card);
  await fs.writeFile(filePath(ogRel(event.id, guest.token)), og);
  db.update(guests).set({ imageRev: design.rev }).where(eq(guests.id, guest.id)).run();
}

/** Returns image bytes for a guest, generating them first if missing or out of date. */
export async function getGuestImage(
  event: EventRow,
  guest: Guest,
  kind: 'card' | 'og',
): Promise<Buffer | null> {
  const design = getDesign(event.id);
  if (!design) return null;
  const rel = kind === 'card' ? cardRel(event.id, guest.token) : ogRel(event.id, guest.token);
  if (guest.imageRev === design.rev) {
    try {
      return await fs.readFile(filePath(rel));
    } catch {
      /* fall through and regenerate */
    }
  }
  await generateForGuest(event, design, guest);
  return fs.readFile(filePath(rel));
}

export function staleCount(eventId: string): number {
  const d = getDesign(eventId);
  if (!d) return 0;
  return db
    .select({ id: guests.id })
    .from(guests)
    .where(and(eq(guests.eventId, eventId), lt(guests.imageRev, d.rev)))
    .all().length;
}

const running = new Set<string>();

/** Starts a background job that renders every guest's image. Returns false if one is already running. */
export function startGeneration(eventId: string, mode: 'all' | 'stale'): boolean {
  if (running.has(eventId)) return false;
  const event = db.select().from(events).where(eq(events.id, eventId)).get();
  const design = getDesign(eventId);
  if (!event || !design) return false;
  let list = db.select().from(guests).where(eq(guests.eventId, eventId)).all();
  if (mode === 'stale') list = list.filter((g) => g.imageRev < design.rev);
  running.add(eventId);
  db.update(events).set({ genStatus: 'running', genDone: 0, genTotal: list.length, genError: null }).where(eq(events.id, eventId)).run();

  void (async () => {
    let done = 0;
    let firstError: string | null = null;
    const queue = [...list];
    const worker = async () => {
      for (;;) {
        const g = queue.shift();
        if (!g) return;
        try {
          await generateForGuest(event, design, g);
        } catch (e) {
          firstError ??= `${g.name}: ${e instanceof Error ? e.message : String(e)}`;
        }
        done++;
        if (done % 5 === 0 || done === list.length) {
          db.update(events).set({ genDone: done }).where(eq(events.id, eventId)).run();
        }
      }
    };
    try {
      await Promise.all([worker(), worker(), worker()]);
      db.update(events)
        .set({ genStatus: firstError ? 'error' : 'done', genDone: done, genError: firstError })
        .where(eq(events.id, eventId))
        .run();
    } catch (e) {
      db.update(events).set({ genStatus: 'error', genError: e instanceof Error ? e.message : String(e) }).where(eq(events.id, eventId)).run();
    } finally {
      running.delete(eventId);
    }
  })();
  return true;
}
