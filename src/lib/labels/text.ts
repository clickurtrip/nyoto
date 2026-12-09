import { FONTS, getSharp } from '../imaging/fonts';
import type { FontKey } from '../types';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const xml = esc;

const cache = new Map<string, number>();

/** The width of a piece of text when the font size is 1 unit. Shaping is done by the same engine that draws the label. */
export async function unitWidth(text: string, font: FontKey, weight: number, italic: boolean): Promise<number> {
  if (!text) return 0;
  const key = `${font}|${weight}|${italic ? 1 : 0}|${text}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const sharp = await getSharp();
  const f = FONTS[font] ?? FONTS.playfair;
  const markup = `<span weight="${weight}"${italic ? ' style="italic"' : ''}>${esc(text)}</span>`;
  let w = text.length * 55;
  try {
    const md = await sharp({ text: { text: markup, font: `${f.families} 100`, dpi: 72, rgba: true } }).metadata();
    w = md.width ?? w;
  } catch { /* keep the estimate */ }
  const r = w / 100;
  if (cache.size > 20000) cache.clear();
  cache.set(key, r);
  return r;
}

const INDIC = /[ऀ-෿]/;
export const lineFactor = (text: string) => (INDIC.test(text) ? 1.6 : 1.28);

export type Block = {
  text: string; font: FontKey; size: number; weight: number; italic?: boolean; color: string;
  maxLines: number; gapAfter?: number; // gap after, in multiples of size
  opacity?: number;
};
type Laid = { b: Block; lines: string[]; size: number; lineH: number };

/** Splits text into lines that fit maxW at a given size. Existing line breaks and commas are kept as good places to break. */
async function wrap(text: string, b: Block, size: number, maxW: number): Promise<string[]> {
  const out: string[] = [];
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const space = (await unitWidth('a a', b.font, b.weight, !!b.italic)) - 2 * (await unitWidth('a', b.font, b.weight, !!b.italic));
  for (const para of paragraphs) {
    // pieces: comma-separated parts first, then single words when a part is too long on its own
    const parts = para.includes('\n') || !/,/.test(para) ? [para] : para.split(/(?<=,)\s*/);
    const words: string[] = [];
    for (const part of parts) {
      const w = await unitWidth(part, b.font, b.weight, !!b.italic);
      if (w * size <= maxW) words.push(part);
      else words.push(...part.split(/\s+/));
    }
    let line = '', lineW = 0;
    for (const w of words) {
      const ww = (await unitWidth(w, b.font, b.weight, !!b.italic)) * size;
      const add = line ? space * size : 0;
      if (line && lineW + add + ww > maxW) { out.push(line); line = w; lineW = ww; }
      else { line = line ? `${line} ${w}` : w; lineW += add + ww; }
    }
    if (line) out.push(line);
  }
  return out;
}

/** Fits a stack of text blocks inside a box. Returns SVG text elements. */
export async function stack(blocks: Block[], box: { x: number; y: number; w: number; h: number }, align: 'center' | 'left', vAlign: 'middle' | 'top' = 'middle'): Promise<string> {
  const live = blocks.filter((b) => b.text && b.text.trim());
  if (!live.length) return '';
  const laid: Laid[] = [];
  for (const b of live) {
    let size = b.size;
    let lines = await wrap(b.text, b, size, box.w);
    // the widest line decides whether the block must shrink to fit the width
    const widest = async (ls: string[], s: number) => Math.max(...(await Promise.all(ls.map(async (l) => (await unitWidth(l, b.font, b.weight, !!b.italic)) * s))));
    if (lines.length > b.maxLines) {
      // too many lines at this size: shrink until it fits, then trim whatever is left
      for (let i = 0; i < 6 && lines.length > b.maxLines; i++) { size *= 0.88; lines = await wrap(b.text, b, size, box.w); }
      if (lines.length > b.maxLines) { lines = lines.slice(0, b.maxLines); lines[lines.length - 1] = lines[lines.length - 1].replace(/[,\s]*$/, '') + '…'; }
    }
    const wd = await widest(lines, size);
    if (wd > box.w) size *= box.w / wd;
    laid.push({ b, lines, size: Math.max(size, b.size * 0.35), lineH: size * lineFactor(b.text) });
  }
  const total = () => laid.reduce((s, l, i) => s + l.lines.length * l.lineH + (i < laid.length - 1 ? (l.b.gapAfter ?? 0.2) * l.size : 0), 0);
  let t = total();
  if (t > box.h) {
    const k = Math.max(0.4, box.h / t);
    for (const l of laid) { l.size *= k; l.lineH *= k; }
    t = total();
  }
  let y = vAlign === 'middle' ? box.y + Math.max(0, (box.h - t) / 2) : box.y;
  const x = align === 'center' ? box.x + box.w / 2 : box.x;
  let out = '';
  laid.forEach((l, i) => {
    const fam = (FONTS[l.b.font] ?? FONTS.playfair).families;
    for (const line of l.lines) {
      const base = y + (l.lineH - l.size) / 2 + l.size * 0.82;
      out += `<text x="${Math.round(x * 10) / 10}" y="${Math.round(base * 10) / 10}" text-anchor="${align === 'center' ? 'middle' : 'start'}" font-family="${fam}" font-size="${Math.round(l.size * 100) / 100}" font-weight="${l.b.weight}"${l.b.italic ? ' font-style="italic"' : ''} fill="${l.b.color}"${l.b.opacity ? ` fill-opacity="${l.b.opacity}"` : ''}>${esc(line)}</text>`;
      y += l.lineH;
    }
    if (i < laid.length - 1) y += (l.b.gapAfter ?? 0.2) * l.size;
  });
  return out;
}
