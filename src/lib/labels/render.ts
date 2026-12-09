import QRCode from 'qrcode';
import { PDFDocument } from 'pdf-lib';
import { asc, eq } from 'drizzle-orm';
import { db } from '../db';
import { designs, events, guests, type EventRow } from '../schema';
import { APP_URL } from '../config';
import { dateMedium } from '../format';
import { getSharp } from '../imaging/fonts';
import { parseLayers } from '../imaging/render';
import { deco } from './designs';
import { layoutFor, type Layout } from './presets';
import { stack, xml, type Block } from './text';
import { COLORS, type LabelItem, type LabelOptions } from './types';

export const MAX_LABELS = 3000;
const INK = '#1d1a1f';

/** An accent colour taken from the event's own card design, so labels match the invitation. */
export function eventAccent(eventId: string): string {
  const d = db.select().from(designs).where(eq(designs.eventId, eventId)).get();
  if (d) {
    const ls = parseLayers(d.layers).filter((l) => /^#[0-9a-f]{6}$/i.test(l.color)).sort((a, b) => b.size - a.size);
    for (const l of ls) {
      const n = parseInt(l.color.slice(1), 16);
      const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
      if (lum < 0.75 && lum > 0.08) return l.color;
    }
  }
  return COLORS[0].hex;
}

export function resolveColor(opts: LabelOptions, eventId: string): string {
  if (opts.color === 'event') return eventAccent(eventId);
  if (/^#[0-9a-f]{6}$/i.test(opts.color)) return opts.color;
  return (COLORS.find((c) => c.id === opts.color) ?? COLORS[0]).hex;
}

/** The people (or tables) to print, in printing order. */
export function selectItems(eventId: string, opts: LabelOptions): LabelItem[] {
  const rows = db.select().from(guests).where(eq(guests.eventId, eventId)).all().sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
    .filter((g) => g.name !== 'Removed guest')
    .filter((g) => (opts.who === 'offline' ? !g.phone : opts.who === 'online' ? !!g.phone : opts.who === 'group' ? g.groupName === opts.group : true));
  const base: LabelItem[] = rows.map((g) => ({ name: g.name, group: g.groupName, address: g.address, table: g.tableNo, pax: g.pax, family: g.family, token: g.token }));
  if (opts.kind === 'table') {
    const key = (g: LabelItem) => g.table || g.group || '';
    const seen = new Map<string, number>();
    for (const g of base) { const k = key(g); if (k) seen.set(k, (seen.get(k) ?? 0) + g.pax); }
    return [...seen.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([k, n]) => ({ name: k, group: null, address: null, table: k, pax: n, family: false, token: '' }));
  }
  if (opts.kind === 'seat') base.sort((a, b) => (a.table ?? '￿').localeCompare(b.table ?? '￿', undefined, { numeric: true }) || a.name.localeCompare(b.name, undefined, { numeric: true }));
  const out: LabelItem[] = [];
  for (const g of base) for (let i = 0; i < Math.max(1, opts.copies); i++) out.push(g);
  return out;
}

export function planPages(layout: Layout, opts: LabelOptions, count: number) {
  const offset = Math.min(Math.max(0, (opts.start || 1) - 1), layout.perPage - 1);
  return { offset, pages: Math.max(1, Math.ceil((offset + count) / layout.perPage)) };
}

function qrSvg(text: string, x: number, y: number, size: number, color: string): string {
  const q = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const n = q.modules.size, data = q.modules.data;
  const cell = size / (n + 2); // one-module quiet zone is built in
  let d = '';
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!data[r * n + c]) { c++; continue; }
      let e = c;
      while (e < n && data[r * n + e]) e++;
      d += `M${(x + (c + 1) * cell).toFixed(1)} ${(y + (r + 1) * cell).toFixed(1)}h${((e - c) * cell).toFixed(1)}v${cell.toFixed(1)}h${(-(e - c) * cell).toFixed(1)}z`;
      c = e;
    }
  }
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="${INK}"/>`;
}

type Ctx = { event: EventRow; opts: LabelOptions; color: string };

const eventLine = (ctx: Ctx) => ctx.event.coupleNames;
const dateLine = (ctx: Ctx) => (ctx.event.eventDate ? dateMedium(ctx.event.eventDate) : '');

async function labelContent(item: LabelItem, ctx: Ctx, W: number, H: number, hole: boolean): Promise<string> {
  const { opts, color } = ctx;
  const d = deco(opts.design, W, H, color);
  const pad = d.inset;
  const box = { x: pad, y: pad + d.topReserve, w: W - 2 * pad, h: H - 2 * pad - d.topReserve };
  const font = opts.font;
  const align = d.align;
  const B = (b: Partial<Block> & { text: string; size: number }): Block => ({ font, weight: 400, color: INK, maxLines: 1, ...b });

  if (opts.kind === 'address') {
    let tbox = box, qr = '';
    if (opts.showQr && item.token) {
      const q = Math.min(box.h * 0.85, box.w * 0.34);
      qr = qrSvg(`${APP_URL}/i/${item.token}`, box.x + box.w - q, box.y + (box.h - q) / 2, q, INK);
      tbox = { x: box.x, y: box.y, w: box.w - q - pad * 0.5, h: box.h };
    }
    const hasAddr = opts.showAddress && !!item.address;
    const base = Math.min(box.h * (hasAddr ? 0.25 : 0.36), 150);
    const blocks: Block[] = [
      B({ text: opts.prefix.trim(), size: base * 0.5, color, weight: 500, gapAfter: 0.15 }),
      B({ text: item.name, size: base, weight: 700, maxLines: 2, gapAfter: 0.3 }),
      B({ text: opts.showGroup ? item.group ?? '' : '', size: base * 0.42, italic: true, color: '#555', gapAfter: 0.25 }),
      B({ text: hasAddr ? item.address! : '', size: base * 0.44, maxLines: 4 }),
    ];
    return d.svg + qr + (await stack(blocks, tbox, qr ? 'left' : align));
  }

  if (opts.kind === 'table') {
    const blocks: Block[] = [
      B({ text: opts.prefix.trim() || 'Table', size: Math.min(box.h * 0.12, 80), color, weight: 500, gapAfter: 0.2 }),
      B({ text: item.name, size: Math.min(box.h * 0.5, box.w * 0.55, 420), weight: 700, maxLines: 2, gapAfter: 0.15 }),
      B({ text: opts.showEventLine ? eventLine(ctx) : '', size: Math.min(box.h * 0.07, 50), italic: true, color: '#555' }),
    ];
    return d.svg + (await stack(blocks, box, align));
  }

  if (opts.kind === 'tag') {
    const hr = hole ? 95 : 0;
    const tb = { x: box.x, y: box.y + hr, w: box.w, h: box.h - hr };
    const base = Math.min(tb.h * 0.2, tb.w * 0.2, 110);
    const blocks: Block[] = [
      B({ text: opts.prefix.trim() || 'For', size: base * 0.5, color, weight: 500, gapAfter: 0.1 }),
      B({ text: item.name, size: base, weight: 700, maxLines: 3, gapAfter: 0.5 }),
      B({ text: opts.message.trim(), size: base * 0.45, italic: true, maxLines: 3, gapAfter: 0.5, color: '#444' }),
      B({ text: opts.showEventLine ? eventLine(ctx) : '', size: base * 0.46, color, weight: 600, gapAfter: 0.1 }),
      B({ text: opts.showDate ? dateLine(ctx) : '', size: base * 0.36, color: '#666' }),
    ];
    const holeMark = hole && opts.cutLines ? `<circle cx="${W / 2}" cy="${pad + 38}" r="25" fill="#fff" stroke="#9a9a9a" stroke-width="1.5" stroke-dasharray="5 4"/>` : '';
    return d.svg + holeMark + (await stack(blocks, tb, align));
  }

  // seat card: a tent card is printed once and folded, so the top half is the bottom half turned upside down
  const draw = async (w: number, h: number) => {
    const dd = deco(opts.design, w, h, color);
    const p = dd.inset;
    const b = { x: p, y: p + dd.topReserve, w: w - 2 * p, h: h - 2 * p - dd.topReserve };
    const base = Math.min(b.h * 0.36, b.w * 0.2, 160);
    const showTable = opts.showTable && !!item.table;
    const blocks: Block[] = [
      B({ text: opts.welcome.trim(), size: base * 0.38, color, weight: 500, gapAfter: 0.2 }),
      B({ text: item.name, size: base, weight: 700, maxLines: 2, gapAfter: 0.25 }),
      B({ text: showTable ? `Table ${item.table}` : '', size: base * 0.42, color, weight: 600, gapAfter: 0.2 }),
      B({ text: opts.showEventLine ? eventLine(ctx) : '', size: base * 0.3, italic: true, color: '#666' }),
    ];
    return dd.svg + (await stack(blocks, b, dd.align));
  };
  if (ctx.opts.kind === 'seat' && layoutFold(ctx)) {
    const half = await draw(W, H / 2);
    return `<g transform="translate(0 ${H / 2})">${half}</g><g transform="rotate(180 ${W / 2} ${H / 2})"><g transform="translate(0 ${H / 2})">${half}</g></g>`
      + (opts.cutLines ? `<line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#9a9a9a" stroke-width="1.2" stroke-dasharray="7 5"/>` : '');
  }
  return draw(W, H);
}

const foldMap = new WeakMap<Ctx, boolean>();
const layoutFold = (ctx: Ctx) => foldMap.get(ctx) ?? false;

function watermarkSvg(pw: number, ph: number): string {
  const size = Math.round(Math.min(pw, ph) * 0.085);
  const t = (cy: number) => `<text x="${pw / 2}" y="${cy}" text-anchor="middle" font-family="Poppins,Noto Sans" font-weight="700" font-size="${size}" fill="#c1121f" fill-opacity="0.2" transform="rotate(-32 ${pw / 2} ${cy})">NYOTO PREVIEW</text>`;
  const t2 = (cy: number) => `<text x="${pw / 2}" y="${cy}" text-anchor="middle" font-family="Poppins,Noto Sans" font-weight="600" font-size="${Math.round(size * 0.36)}" fill="#c1121f" fill-opacity="0.22" transform="rotate(-32 ${pw / 2} ${cy})">Unlock labels to print without this mark</text>`;
  return [0.2, 0.5, 0.8].map((k) => t(ph * k) + t2(ph * k + size * 0.7)).join('');
}

export type RenderCtx = { event: EventRow; opts: LabelOptions; items: LabelItem[]; layout: Layout; color: string };

/** One sheet as a PNG. */
export async function renderPage(r: RenderCtx, pageIndex: number, o: { dpi: number; watermark: boolean; format?: 'png' | 'jpeg' }): Promise<Buffer> {
  const sharp = await getSharp();
  const { layout: L, opts } = r;
  const { offset } = planPages(L, opts, r.items.length);
  const ctx: Ctx = { event: r.event, opts, color: r.color };
  foldMap.set(ctx, L.fold);
  const W = Math.round(L.w * 10), H = Math.round(L.h * 10);
  const pxW = Math.round((L.pageW / 25.4) * o.dpi), pxH = Math.round((L.pageH / 25.4) * o.dpi);
  const first = pageIndex * L.perPage - offset;
  let body = '';
  for (let cell = 0; cell < L.perPage; cell++) {
    const idx = first + cell;
    if (idx < 0 || idx >= r.items.length) continue;
    const col = cell % L.cols, row = Math.floor(cell / L.cols);
    const x = Math.round((L.left + col * (L.w + L.gapX)) * 10), y = Math.round((L.top + row * (L.h + L.gapY)) * 10);
    const content = await labelContent(r.items[idx], ctx, W, H, L.hole);
    const cut = !L.sheet && opts.cutLines ? `<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#b8b8b8" stroke-width="1.2" stroke-dasharray="6 5"/>` : '';
    body += `<g transform="translate(${x} ${y})"><clipPath id="c${cell}"><rect width="${W}" height="${H}"/></clipPath><g clip-path="url(#c${cell})">${content}</g>${cut}</g>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pxW}" height="${pxH}" viewBox="0 0 ${Math.round(L.pageW * 10)} ${Math.round(L.pageH * 10)}"><rect width="100%" height="100%" fill="#fff"/>${body}${o.watermark ? watermarkSvg(L.pageW * 10, L.pageH * 10) : ''}</svg>`;
  const img = sharp(Buffer.from(svg), { density: 72 });
  return o.format === 'jpeg' ? img.flatten({ background: '#fff' }).jpeg({ quality: 76 }).toBuffer() : img.png({ compressionLevel: 3 }).toBuffer();
}

/** The whole job as a PDF. Pages past the free allowance carry the preview mark unless the account is unlocked. */
export async function buildPdf(r: RenderCtx, freePages: number, unlocked: boolean): Promise<Buffer> {
  const { pages } = planPages(r.layout, r.opts, r.items.length);
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${r.event.coupleNames} labels`);
  pdf.setCreator('Nyoto');
  const dpi = Math.max(r.layout.pageW, r.layout.pageH) > 330 ? 200 : 300;
  const pt = (mm: number) => (mm / 25.4) * 72;
  for (let i = 0; i < pages; i++) {
    const jpg = await renderPage(r, i, { dpi, watermark: !unlocked && i >= freePages, format: 'jpeg' });
    const img = await pdf.embedJpg(jpg);
    const page = pdf.addPage([pt(r.layout.pageW), pt(r.layout.pageH)]);
    page.drawImage(img, { x: 0, y: 0, width: pt(r.layout.pageW), height: pt(r.layout.pageH) });
  }
  return Buffer.from(await pdf.save());
}

export { layoutFor };
export const eventById = (id: string) => db.select().from(events).where(eq(events.id, id)).get();
