import fs from 'node:fs/promises';
import path from 'node:path';
import { and, eq, inArray } from 'drizzle-orm';
import { db, filePath } from './db';
import { guestFiles, guestTravel, guests, type GuestFile } from './schema';
import { newId } from './ids';
import { getSharp } from './imaging/fonts';

export type Kind = 'id' | 'ticket' | 'photo';

export const KINDS: Record<Kind, { label: string; plural: string; max: number; pdf: boolean }> = {
  id: { label: 'ID card', plural: 'ID cards', max: 4, pdf: true },
  ticket: { label: 'Travel ticket', plural: 'Travel tickets', max: 3, pdf: true },
  photo: { label: 'Photo', plural: 'Photos', max: 1, pdf: false },
};
export const isKind = (k: unknown): k is Kind => k === 'id' || k === 'ticket' || k === 'photo';
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** What a file really is, judged by its first bytes (the name and the type sent by the browser can be anything). */
export function sniff(buf: Buffer): 'jpeg' | 'png' | 'webp' | 'pdf' | 'heic' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (buf.subarray(4, 8).toString('latin1') === 'ftyp' && /^(heic|heix|mif1|msf1|hevc)/.test(buf.subarray(8, 12).toString('latin1'))) return 'heic';
  return null;
}

export class UploadError extends Error {}

export function filesOfGuest(guestId: string, kind?: Kind): GuestFile[] {
  const rows = db.select().from(guestFiles).where(eq(guestFiles.guestId, guestId)).all();
  return (kind ? rows.filter((r) => r.kind === kind) : rows).sort((a, b) => a.createdAt - b.createdAt);
}

/** Checks, cleans and stores one file. Photos of ID cards and tickets are shrunk and stripped of location data. */
export async function saveGuestFile(o: { eventId: string; guestId: string; kind: Kind; buf: Buffer; name?: string | null; source: 'web' | 'whatsapp' }): Promise<GuestFile> {
  const cfg = KINDS[o.kind];
  if (o.buf.length > MAX_UPLOAD_BYTES) throw new UploadError('That file is larger than 10 MB. Please send a smaller photo or PDF.');
  const type = sniff(o.buf);
  if (!type) throw new UploadError('Please send a photo (JPG, PNG) or a PDF.');
  if (type === 'pdf' && !cfg.pdf) throw new UploadError('Please send a photo for this, not a PDF.');
  const existing = filesOfGuest(o.guestId, o.kind);
  if (cfg.max > 1 && existing.length >= cfg.max) throw new UploadError(`You can add up to ${cfg.max} files here. Remove one first.`);

  let data = o.buf;
  let ext = 'pdf';
  let mime = 'application/pdf';
  if (type !== 'pdf') {
    const sharp = await getSharp();
    try {
      const side = o.kind === 'photo' ? 1400 : 2200;
      // sharp drops EXIF (including GPS) unless asked to keep it
      data = await sharp(o.buf, { failOn: 'none' }).rotate().resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    } catch {
      throw new UploadError(type === 'heic' ? 'This iPhone photo format could not be read. Please send it as JPG, or take a screenshot.' : 'That image could not be read. Please try another photo.');
    }
    ext = 'jpg';
    mime = 'image/jpeg';
  }
  // one profile photo: the new one replaces the old
  if (cfg.max === 1) for (const r of existing) await removeGuestFile(r.id);

  const id = newId();
  const rel = `guest-files/${o.eventId}/${o.guestId}/${id}.${ext}`;
  const full = filePath(rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data, { mode: 0o600 });
  const row: GuestFile = { id, eventId: o.eventId, guestId: o.guestId, kind: o.kind, file: rel, mime, size: data.length, name: (o.name || '').slice(0, 120) || null, source: o.source, createdAt: Date.now() };
  db.insert(guestFiles).values(row).run();
  if (o.kind !== 'photo') db.update(guests).set({ docsConsentAt: Date.now() }).where(and(eq(guests.id, o.guestId))).run();
  return row;
}

export async function removeGuestFile(fileId: string): Promise<void> {
  const row = db.select().from(guestFiles).where(eq(guestFiles.id, fileId)).get();
  if (!row) return;
  db.delete(guestFiles).where(eq(guestFiles.id, fileId)).run();
  await fs.rm(filePath(row.file), { force: true }).catch(() => {});
}

/** Removes everything collected from the given guests (used when guests are removed). */
export async function purgeGuests(guestIds: string[]): Promise<void> {
  if (!guestIds.length) return;
  for (let i = 0; i < guestIds.length; i += 400) {
    const chunk = guestIds.slice(i, i + 400);
    const rows = db.select().from(guestFiles).where(inArray(guestFiles.guestId, chunk)).all();
    for (const r of rows) await fs.rm(filePath(r.file), { force: true }).catch(() => {});
    db.delete(guestFiles).where(inArray(guestFiles.guestId, chunk)).run();
    db.delete(guestTravel).where(inArray(guestTravel.guestId, chunk)).run();
  }
}

/** Removes everything collected for an event (used when the event is deleted). */
export async function purgeEvent(eventId: string): Promise<void> {
  db.delete(guestFiles).where(eq(guestFiles.eventId, eventId)).run();
  db.delete(guestTravel).where(eq(guestTravel.eventId, eventId)).run();
  await fs.rm(filePath(`guest-files/${eventId}`), { recursive: true, force: true }).catch(() => {});
}

export async function readGuestFile(row: GuestFile): Promise<Buffer> {
  return fs.readFile(filePath(row.file));
}

export const extOf = (row: Pick<GuestFile, 'mime'>) => (row.mime === 'application/pdf' ? 'pdf' : 'jpg');
