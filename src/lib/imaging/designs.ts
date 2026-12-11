import fs from 'node:fs/promises';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { db, filePath } from '../db';
import { designs, type DesignRow } from '../schema';
import { newId } from '../ids';
import type { Layer } from '../types';
import { getSharp } from './fonts';
import { CARD_H, CARD_W, ensureTemplateBg, getTemplate } from './templates';

export function getDesign(eventId: string): DesignRow | undefined {
  return db.select().from(designs).where(eq(designs.eventId, eventId)).get();
}

function upsert(eventId: string, patch: Partial<DesignRow> & Pick<DesignRow, 'bgFile' | 'width' | 'height' | 'layers'>) {
  const existing = getDesign(eventId);
  if (existing) {
    db.update(designs)
      .set({ ...patch, rev: existing.rev + 1, updatedAt: Date.now() })
      .where(eq(designs.id, existing.id))
      .run();
  } else {
    db.insert(designs)
      .values({ id: newId(), eventId, source: 'builtin', builtinKey: null, rev: 1, updatedAt: Date.now(), ...patch })
      .run();
  }
  return getDesign(eventId)!;
}

export async function applyBuiltinDesign(eventId: string, key: string): Promise<DesignRow> {
  const t = getTemplate(key);
  if (!t) throw new Error('Unknown template');
  const bgFile = await ensureTemplateBg(key);
  return upsert(eventId, {
    source: 'builtin',
    builtinKey: key,
    bgFile,
    width: CARD_W,
    height: CARD_H,
    layers: JSON.stringify(t.layers()),
  });
}

/** Layers for a finished card that already shows the couple, date and venue: only the guest's name and count are added. */
export function defaultUploadLayers(w: number, h: number, tone: 'light' | 'dark' = 'dark'): Layer[] {
  const boxW = Math.round(w * 0.78);
  const ink = tone === 'dark' ? '#ffffff' : '#3b0a2e';
  return [
    {
      id: 'guest', label: 'Guest name', text: '{{name}}',
      x: Math.round((w - boxW) / 2), y: Math.round(h * 0.78), w: boxW, h: Math.round(h * 0.07),
      align: 'center', valign: 'middle', font: 'playfair', size: Math.round(w * 0.055), weight: 700, color: ink,
    },
    {
      id: 'pax', label: 'Guest count', text: '{{paxText}}',
      x: Math.round((w - boxW) / 2), y: Math.round(h * 0.855), w: boxW, h: Math.round(h * 0.04),
      align: 'center', valign: 'middle', font: 'cormorant', size: Math.round(w * 0.035), weight: 600, color: ink,
    },
  ];
}

/** 'complete': the picture already has every detail, so only the guest name and count are added.
 *  'background': the picture is just artwork, so the couple, date, time and venue are added too. */
export type CardMode = 'complete' | 'background';

export async function applyUploadedBackground(eventId: string, input: Buffer, mode: CardMode = 'complete', panel = false): Promise<DesignRow> {
  const sharp = await getSharp();
  let meta;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new Error('That file is not a readable image. Use a JPG or PNG.');
  }
  if (!meta.width || !meta.height) throw new Error('That file is not a readable image.');
  const rel = `events/${eventId}/bg-${Date.now()}.jpg`;
  const full = filePath(rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  const base = sharp(input).rotate().resize({ width: 1600, height: 2400, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' });
  const { info } = await base.jpeg({ quality: 92, mozjpeg: true }).toFile(full).then((info) => ({ info }));
  const prev = getDesign(eventId);
  const bg = { source: 'upload', builtinKey: null, bgFile: rel, width: info.width, height: info.height } as const;
  if (mode === 'background') {
    const tone = await detectTone(input);
    if (panel) await addPanel(full, info.width, info.height, tone);
    return upsert(eventId, { ...bg, layers: JSON.stringify(aiLayers(info.width, info.height, tone)) });
  }
  // keep existing layers when they were already placed on an uploaded card of the same shape
  const keep = prev && prev.source === 'upload' && prev.width === info.width && prev.height === info.height && !JSON.parse(prev.layers || '[]').some((l: Layer) => l.id === 'couple');
  const tone = await detectTone(input, { top: 0.74, height: 0.2 });
  return upsert(eventId, { ...bg, layers: keep ? prev!.layers : JSON.stringify(defaultUploadLayers(info.width, info.height, tone)) });
}

export function saveLayers(eventId: string, layers: Layer[]): DesignRow {
  const d = getDesign(eventId);
  if (!d) throw new Error('No design yet');
  return upsert(eventId, { bgFile: d.bgFile, width: d.width, height: d.height, layers: JSON.stringify(layers) });
}

export type CardTone = 'light' | 'dark';

/** Text layout for cards without built-in artwork (AI pictures and plain colours). The couple, date, time and venue are
 * already filled in; only the guest name and guest count change per card. */
export function aiLayers(w: number, h: number, tone: CardTone): Layer[] {
  const ink = tone === 'dark' ? '#fff1d6' : '#4a1030';
  const soft = tone === 'dark' ? '#f3d9a4' : '#7a2a55';
  const x = Math.round(w * 0.14);
  const bw = Math.round(w * 0.72);
  const L = (id: string, label: string, text: string, y: number, hh: number, font: Layer['font'], size: number, weight: Layer['weight'], color: string, italic = false): Layer => ({
    id, label, text, x, y: Math.round(h * y), w: bw, h: Math.round(h * hh),
    align: 'center', valign: 'middle', font, size: Math.round(w * size), weight, color, italic,
  });
  return [
    L('host', 'Host line', '{{host}}', 0.185, 0.045, 'cormorant', 0.026, 600, soft, true),
    L('intro', 'Intro', 'request the pleasure of your company at the wedding of', 0.235, 0.07, 'cormorant', 0.03, 600, ink),
    L('couple', 'Couple names', '{{couple}}', 0.315, 0.14, 'greatvibes', 0.11, 400, ink),
    L('date', 'Date', '{{dateLong}}', 0.465, 0.05, 'playfair', 0.04, 600, ink),
    L('time', 'Time', '{{time}}', 0.512, 0.04, 'cormorant', 0.032, 600, soft),
    L('venue', 'Venue', '{{venue}}', 0.553, 0.045, 'cormorant', 0.032, 600, ink),
    L('city', 'City', '{{city}}', 0.597, 0.04, 'cormorant', 0.03, 500, soft),
    L('dear', 'Dear', 'Dear', 0.655, 0.03, 'cormorant', 0.028, 500, soft, true),
    L('guest', 'Guest name', '{{name}}', 0.685, 0.09, 'playfair', 0.058, 700, ink),
    L('pax', 'Guest count', '{{paxText}}', 0.775, 0.045, 'cormorant', 0.034, 600, soft),
  ];
}

const AI_W = 1200;
const AI_H = 1800;

/** Looks at part of a picture (the middle by default) and says whether text on it should be light or dark. */
export async function detectTone(input: Buffer, region: { top: number; height: number } = { top: 0.2, height: 0.6 }): Promise<CardTone> {
  const sharp = await getSharp();
  const rows = 100;
  const top = Math.min(rows - 4, Math.round(region.top * rows));
  const height = Math.max(4, Math.min(rows - top, Math.round(region.height * rows)));
  const { data } = await sharp(input).rotate().resize(60, rows, { fit: 'cover' }).extract({ left: 12, top, width: 36, height }).greyscale().raw().toBuffer({ resolveWithObject: true });
  let sum = 0;
  for (const v of data) sum += v;
  return sum / data.length < 135 ? 'dark' : 'light';
}

/** Draws the soft panel behind the text, onto an image file that has already been saved. */
async function addPanel(file: string, W: number, H: number, tone: CardTone): Promise<void> {
  const sharp = await getSharp();
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="${W * 0.09}" y="${H * 0.16}" width="${W * 0.82}" height="${H * 0.70}" rx="${Math.round(W * 0.037)}" fill="${tone === 'dark' ? '#000000' : '#ffffff'}" fill-opacity="${tone === 'dark' ? 0.42 : 0.68}"/></svg>`,
  );
  const out = await sharp(file).composite([{ input: svg }]).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
  await fs.writeFile(file, out);
}

/** Uses an AI-made picture as the card. 'background' adds our text layout (and an optional soft panel);
 *  'complete' keeps the picture exactly as drawn and only adds the guest name and count. */
export async function applyAiBackground(eventId: string, input: Buffer, tone: CardTone | 'auto', panel = true, mode: CardMode = 'background'): Promise<DesignRow> {
  const sharp = await getSharp();
  const W = AI_W;
  const H = AI_H;
  const rel = `events/${eventId}/bg-${Date.now()}.jpg`;
  const full = filePath(rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await sharp(input).rotate().resize({ width: W, height: H, fit: 'cover' }).flatten({ background: '#ffffff' }).jpeg({ quality: 92, mozjpeg: true }).toFile(full);
  if (mode === 'complete') {
    const t: CardTone = tone === 'auto' ? await detectTone(input, { top: 0.74, height: 0.2 }) : tone;
    return upsert(eventId, { source: 'upload', builtinKey: null, bgFile: rel, width: W, height: H, layers: JSON.stringify(defaultUploadLayers(W, H, t)) });
  }
  const t: CardTone = tone === 'auto' ? await detectTone(input) : tone;
  if (panel) await addPanel(full, W, H, t);
  return upsert(eventId, { source: 'upload', builtinKey: null, bgFile: rel, width: W, height: H, layers: JSON.stringify(aiLayers(W, H, t)) });
}

export const PLAIN_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Tone of text that reads well on a given background colour. */
export function toneForColor(hex: string): CardTone {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum < 140 ? 'dark' : 'light';
}

/** A plain colour card with a thin border (cached by colour). */
export async function ensurePlainBg(hex: string): Promise<{ rel: string; tone: CardTone }> {
  if (!PLAIN_COLOR_RE.test(hex)) throw new Error('Choose a valid colour');
  const color = hex.toLowerCase();
  const tone = toneForColor(color);
  const rel = `_plain/${color.slice(1)}.jpg`;
  const full = filePath(rel);
  try {
    await fs.access(full);
    return { rel, tone };
  } catch {
    // make it
  }
  const sharp = await getSharp();
  const accent = tone === 'dark' ? '#d9b45a' : '#9a7b2f';
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${AI_W}" height="${AI_H}"><rect width="100%" height="100%" fill="${color}"/>` +
      `<rect x="48" y="48" width="${AI_W - 96}" height="${AI_H - 96}" rx="10" fill="none" stroke="${accent}" stroke-width="3"/>` +
      `<rect x="70" y="70" width="${AI_W - 140}" height="${AI_H - 140}" rx="6" fill="none" stroke="${accent}" stroke-opacity=".55" stroke-width="1.5"/></svg>`,
  );
  await fs.mkdir(path.dirname(full), { recursive: true });
  await sharp(svg).jpeg({ quality: 92 }).toFile(full);
  return { rel, tone };
}

/** Plain colour card with the usual details already filled in. */
export async function applyPlainBackground(eventId: string, hex: string): Promise<DesignRow> {
  const { rel, tone } = await ensurePlainBg(hex);
  return upsert(eventId, { source: 'upload', builtinKey: null, bgFile: rel, width: AI_W, height: AI_H, layers: JSON.stringify(aiLayers(AI_W, AI_H, tone)) });
}

/** Is the card picture of this design still on disk? */
async function bgOnDisk(rel: string): Promise<boolean> {
  try {
    await fs.access(filePath(rel));
    return true;
  } catch {
    return false;
  }
}

/**
 * Makes sure the design's card picture is on the server.
 * Built-in templates and plain colours are drawn again by themselves.
 * An uploaded or AI picture cannot be made again: then this returns 'missing',
 * and the family has to upload the card picture again.
 */
export async function ensureDesignBg(design: DesignRow): Promise<'ok' | 'restored' | 'missing'> {
  if (await bgOnDisk(design.bgFile)) return 'ok';
  try {
    const tpl = /^_templates\/([a-z0-9-]+)-v\d+\.png$/.exec(design.bgFile);
    const key = design.builtinKey ?? tpl?.[1];
    if (key && getTemplate(key)) {
      const rel = await ensureTemplateBg(key);
      if (rel !== design.bgFile) db.update(designs).set({ bgFile: rel }).where(eq(designs.id, design.id)).run();
      return 'restored';
    }
    const plain = /^_plain\/([0-9a-f]{6})\.jpg$/.exec(design.bgFile);
    if (plain) {
      await ensurePlainBg(`#${plain[1]}`);
      return 'restored';
    }
  } catch (e) {
    console.error('[design] could not redraw the card picture', design.bgFile, e);
  }
  console.error(`[design] card picture missing for event ${design.eventId}: ${filePath(design.bgFile)}`);
  return 'missing';
}

/** Plain words for the family when the card picture is gone. */
export const BG_MISSING_MESSAGE =
  'The card picture for this event is missing on the server, so only the text shows. Tap "Change card" and upload your card picture again. If it is the same picture, your text stays where it is.';
