import fs from 'node:fs/promises';
import { filePath } from '../db';
import type { DesignRow, EventRow } from '../schema';
import type { Layer } from '../types';
import { fill } from '../format';
import { guestVars } from '../tokens';
import { FONTS, getSharp } from './fonts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hex = (c: string) => (/^#[0-9a-fA-F]{6}$/.test(c) ? c : '#000000');

export function parseLayers(json: string): Layer[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? (v as Layer[]) : [];
  } catch {
    return [];
  }
}

type Overlay = { input: Buffer; raw: { width: number; height: number; channels: 4 }; left: number; top: number };

async function renderText(layer: Layer, text: string, size: number, width: number) {
  const sharp = await getSharp();
  const f = FONTS[layer.font] ?? FONTS.playfair;
  const alpha = layer.opacity != null && layer.opacity < 100 ? ` alpha="${Math.max(1, Math.round(layer.opacity))}%"` : '';
  const ls = layer.letterSpacing ? ` letter_spacing="${Math.round(layer.letterSpacing * 1024)}"` : '';
  const markup = `<span foreground="${hex(layer.color)}" weight="${layer.weight}"${layer.italic ? ' style="italic"' : ''}${alpha}${ls}>${esc(text)}</span>`;
  const { data, info } = await sharp({
    text: {
      text: markup,
      font: `${f.families} ${size}`,
      width: Math.max(10, Math.round(width)),
      dpi: 72,
      rgba: true,
      align: layer.align,
      spacing: layer.lineGap ?? 0,
      wrap: 'word-char',
    },
  })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

async function layerOverlay(layer: Layer, vars: Record<string, string>, W: number, H: number): Promise<Overlay | null> {
  const text = fill(layer.text, vars).replace(/[ \t]+\n/g, '\n').trim();
  if (!text) return null;
  let size = Math.max(8, layer.size);
  let img = await renderText(layer, text, size, layer.w);
  for (let i = 0; i < 6 && (img.w > layer.w + 1 || img.h > layer.h + 1); i++) {
    const f = Math.min(layer.w / img.w, layer.h / img.h, 0.96);
    size = Math.max(8, Math.floor(size * f));
    img = await renderText(layer, text, size, layer.w);
    if (size <= 8) break;
  }
  let left = Math.round(layer.x + (layer.align === 'center' ? (layer.w - img.w) / 2 : layer.align === 'right' ? layer.w - img.w : 0));
  let top = Math.round(layer.y + (layer.valign === 'middle' ? (layer.h - img.h) / 2 : layer.valign === 'bottom' ? layer.h - img.h : 0));
  // Keep the overlay inside the canvas (sharp refuses overlays that spill over).
  let { data, w, h } = img;
  const cx = Math.max(0, -left), cy = Math.max(0, -top);
  const cw = Math.min(w - cx, W - Math.max(0, left)), ch = Math.min(h - cy, H - Math.max(0, top));
  if (cw <= 0 || ch <= 0) return null;
  if (cx || cy || cw !== w || ch !== h) {
    const out = Buffer.alloc(cw * ch * 4);
    for (let row = 0; row < ch; row++) data.copy(out, row * cw * 4, ((row + cy) * w + cx) * 4, ((row + cy) * w + cx + cw) * 4);
    data = out; w = cw; h = ch; left = Math.max(0, left); top = Math.max(0, top);
  }
  return { input: data, raw: { width: w, height: h, channels: 4 }, left, top };
}

type DesignLike = Pick<DesignRow, 'bgFile' | 'width' | 'height' | 'layers'>;
type EventLike = Pick<EventRow, 'coupleNames' | 'hostLine' | 'eventDate' | 'venueName' | 'venueCity' | 'title'> & { eventTime?: string | null };

/** Renders the personalised invitation as a JPEG. */
export async function renderCard(
  design: DesignLike,
  event: EventLike,
  guest: { name: string; pax: number; groupName: string | null; family?: boolean },
  opts: { maxWidth?: number; quality?: number } = {},
): Promise<Buffer> {
  const sharp = await getSharp();
  const { width: W, height: H } = design;
  const vars = guestVars(event, guest);
  const layers = parseLayers(design.layers);
  const overlays: Overlay[] = [];
  for (const l of layers) {
    const o = await layerOverlay(l, vars, W, H);
    if (o) overlays.push(o);
  }
  let bg: Buffer;
  try {
    bg = await fs.readFile(filePath(design.bgFile));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') throw new Error('The card picture is missing on the server. Open Card design, tap "Change card" and upload it again.');
    throw e;
  }
  let img = sharp(bg).resize(W, H, { fit: 'fill' }).ensureAlpha().composite(overlays.map((o) => ({ input: o.input, raw: o.raw, left: o.left, top: o.top })));
  const flat = await img.flatten({ background: '#ffffff' }).jpeg({ quality: opts.quality ?? 86, mozjpeg: true }).toBuffer();
  if (opts.maxWidth && opts.maxWidth < W) return sharp(flat).resize({ width: opts.maxWidth }).jpeg({ quality: opts.quality ?? 82, mozjpeg: true }).toBuffer();
  return flat;
}

/** 1200x630 link-preview image (what WhatsApp shows under the link). */
export async function renderOg(card: Buffer): Promise<Buffer> {
  const sharp = await getSharp();
  const meta = await sharp(card).metadata();
  const aspect = (meta.width ?? 3) / (meta.height ?? 4);
  const OW = 1200, OH = 630;
  if (aspect >= 1.5) return sharp(card).resize(OW, OH, { fit: 'cover' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  const back = await sharp(card).resize(OW, OH, { fit: 'cover' }).blur(30).modulate({ brightness: 0.55, saturation: 1.1 }).toBuffer();
  const fh = OH - 40;
  const fw = Math.round(fh * aspect);
  const mask = Buffer.from(`<svg width="${fw}" height="${fh}"><rect width="${fw}" height="${fh}" rx="14" ry="14" fill="#fff"/></svg>`);
  const front = await sharp(card).resize(fw, fh).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  return sharp(back)
    .composite([{ input: front, left: Math.round((OW - fw) / 2), top: Math.round((OH - fh) / 2) }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}
