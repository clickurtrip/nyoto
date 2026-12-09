import fs from 'node:fs/promises';
import path from 'node:path';
import { asc, eq } from 'drizzle-orm';
import { db, filePath } from './db';
import { eventPhotos, type EventPhoto } from './schema';
import { newId } from './ids';
import { getSharp } from './imaging/fonts';
import { MAX_UPLOAD_BYTES, UploadError, sniff } from './guest-files';

export const MAX_GALLERY = 5;

export function photosOf(eventId: string): EventPhoto[] {
  return db.select().from(eventPhotos).where(eq(eventPhotos.eventId, eventId)).orderBy(asc(eventPhotos.position), asc(eventPhotos.createdAt)).all();
}

/** Checks, shrinks and stores one gallery photo. Location data is stripped. */
export async function addPhoto(eventId: string, buf: Buffer): Promise<EventPhoto> {
  if (photosOf(eventId).length >= MAX_GALLERY) throw new UploadError(`You can add up to ${MAX_GALLERY} photos. Remove one first.`);
  if (buf.length > MAX_UPLOAD_BYTES) throw new UploadError('That photo is larger than 10 MB. Please choose a smaller one.');
  const type = sniff(buf);
  if (!type || type === 'pdf') throw new UploadError('Please choose a photo (JPG or PNG).');
  let data: Buffer;
  try {
    const sharp = await getSharp();
    data = await sharp(buf, { failOn: 'none' }).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  } catch {
    throw new UploadError(type === 'heic' ? 'This iPhone photo format could not be read. Please choose a JPG.' : 'That photo could not be read. Please try another one.');
  }
  const id = newId();
  const rel = `events/${eventId}/gallery/${id}.jpg`;
  const full = filePath(rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
  const position = photosOf(eventId).length;
  const row: EventPhoto = { id, eventId, file: rel, size: data.length, position, createdAt: Date.now() };
  db.insert(eventPhotos).values(row).run();
  return row;
}

export async function removePhoto(eventId: string, id: string): Promise<boolean> {
  const row = db.select().from(eventPhotos).where(eq(eventPhotos.id, id)).get();
  if (!row || row.eventId !== eventId) return false;
  db.delete(eventPhotos).where(eq(eventPhotos.id, id)).run();
  await fs.rm(filePath(row.file), { force: true }).catch(() => {});
  return true;
}

export async function readPhoto(eventId: string, id: string): Promise<Buffer | null> {
  const row = db.select().from(eventPhotos).where(eq(eventPhotos.id, id)).get();
  if (!row || row.eventId !== eventId) return null;
  return fs.readFile(filePath(row.file)).catch(() => null);
}
