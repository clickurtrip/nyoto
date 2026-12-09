import { PAGES, type LabelKind, type LabelOptions, type PageId } from './types';

type Sheet = { page: PageId; cols: number; rows: number; left: number; top: number; gapX: number; gapY: number };
export type Preset = { id: string; kind: LabelKind; group: string; label: string; w: number; h: number; sheet?: Sheet; fold?: boolean; hole?: boolean; custom?: boolean };

// Ready-made sticker sheets use the standard measurements of common label paper (Avery-style), so the labels line up.
const A4 = (cols: number, rows: number, w: number, h: number, left: number, top: number, gapX: number, gapY = 0): Sheet => ({ page: 'a4', cols, rows, left, top, gapX, gapY });

export const PRESETS: Preset[] = [
  // Address and name labels for physical cards
  { id: 'a4-21', kind: 'address', group: 'Sticker sheets', label: '21 per A4 sheet (63.5 x 38.1 mm)', w: 63.5, h: 38.1, sheet: A4(3, 7, 63.5, 38.1, 7.2, 15.1, 2.5) },
  { id: 'a4-24', kind: 'address', group: 'Sticker sheets', label: '24 per A4 sheet (63.5 x 33.9 mm)', w: 63.5, h: 33.9, sheet: A4(3, 8, 63.5, 33.9, 7.2, 12.9, 2.5) },
  { id: 'a4-14', kind: 'address', group: 'Sticker sheets', label: '14 per A4 sheet (99.1 x 38.1 mm)', w: 99.1, h: 38.1, sheet: A4(2, 7, 99.1, 38.1, 4.65, 15.1, 2.5) },
  { id: 'a4-16', kind: 'address', group: 'Sticker sheets', label: '16 per A4 sheet (99.1 x 33.9 mm)', w: 99.1, h: 33.9, sheet: A4(2, 8, 99.1, 33.9, 4.65, 12.9, 2.5) },
  { id: 'a4-8', kind: 'address', group: 'Sticker sheets', label: '8 per A4 sheet (99.1 x 67.7 mm)', w: 99.1, h: 67.7, sheet: A4(2, 4, 99.1, 67.7, 4.65, 13.1, 2.5) },
  { id: 'a4-65', kind: 'address', group: 'Sticker sheets', label: '65 per A4 sheet, small (38.1 x 21.2 mm)', w: 38.1, h: 21.2, sheet: A4(5, 13, 38.1, 21.2, 4.7, 10.7, 2.5) },
  { id: 'letter-30', kind: 'address', group: 'Sticker sheets', label: '30 per Letter sheet (66.7 x 25.4 mm)', w: 66.7, h: 25.4, sheet: { page: 'letter', cols: 3, rows: 10, left: 4.76, top: 12.7, gapX: 3.18, gapY: 0 } },
  { id: 'p-70x35', kind: 'address', group: 'Plain paper, cut yourself', label: '70 x 35 mm', w: 70, h: 35 },
  { id: 'p-90x45', kind: 'address', group: 'Plain paper, cut yourself', label: '90 x 45 mm', w: 90, h: 45 },
  { id: 'p-100x50', kind: 'address', group: 'Plain paper, cut yourself', label: '100 x 50 mm', w: 100, h: 50 },
  { id: 'custom-address', kind: 'address', group: 'Your own size', label: 'Custom size', w: 80, h: 40, custom: true },
  // Seat cards
  { id: 'tent-90x50', kind: 'seat', group: 'Folded tent card (reads from both sides)', label: '90 x 50 mm flat, 90 x 25 mm folded', w: 90, h: 50, fold: true },
  { id: 'tent-100x60', kind: 'seat', group: 'Folded tent card (reads from both sides)', label: '100 x 60 mm flat, 100 x 30 mm folded', w: 100, h: 60, fold: true },
  { id: 'tent-120x70', kind: 'seat', group: 'Folded tent card (reads from both sides)', label: '120 x 70 mm flat, 120 x 35 mm folded', w: 120, h: 70, fold: true },
  { id: 'flat-90x55', kind: 'seat', group: 'Flat name card', label: '90 x 55 mm', w: 90, h: 55 },
  { id: 'flat-100x70', kind: 'seat', group: 'Flat name card', label: '100 x 70 mm', w: 100, h: 70 },
  { id: 'custom-seat', kind: 'seat', group: 'Your own size', label: 'Custom size', w: 90, h: 55, custom: true },
  // Table number cards
  { id: 'tbl-a6', kind: 'table', group: 'Table number cards', label: 'A6 (105 x 148 mm)', w: 105, h: 148 },
  { id: 'tbl-a5', kind: 'table', group: 'Table number cards', label: 'A5 (148 x 210 mm)', w: 148, h: 210 },
  { id: 'tbl-100x70', kind: 'table', group: 'Table number cards', label: 'Small (100 x 70 mm)', w: 100, h: 70 },
  { id: 'custom-table', kind: 'table', group: 'Your own size', label: 'Custom size', w: 105, h: 148, custom: true },
  // Gift tags
  { id: 'tag-50x90', kind: 'tag', group: 'Gift and hamper tags', label: 'Tall tag (50 x 90 mm)', w: 50, h: 90, hole: true },
  { id: 'tag-60x100', kind: 'tag', group: 'Gift and hamper tags', label: 'Large tall tag (60 x 100 mm)', w: 60, h: 100, hole: true },
  { id: 'tag-90x50', kind: 'tag', group: 'Gift and hamper tags', label: 'Wide tag (90 x 50 mm)', w: 90, h: 50, hole: true },
  { id: 'tag-70x70', kind: 'tag', group: 'Gift and hamper tags', label: 'Square tag (70 x 70 mm)', w: 70, h: 70, hole: true },
  { id: 'custom-tag', kind: 'tag', group: 'Your own size', label: 'Custom size', w: 50, h: 90, hole: true, custom: true },
];

export const presetsFor = (kind: LabelKind) => PRESETS.filter((p) => p.kind === kind);
export const findPreset = (kind: LabelKind, id: string) => presetsFor(kind).find((p) => p.id === id) ?? presetsFor(kind)[0];

export type Layout = {
  pageW: number; pageH: number; cols: number; rows: number; left: number; top: number; gapX: number; gapY: number;
  w: number; h: number; perPage: number; sheet: boolean; fold: boolean; hole: boolean;
};

export class LayoutError extends Error {}

/** Where every label goes on the page, in millimetres. */
export function layoutFor(opts: LabelOptions): Layout {
  const p = findPreset(opts.kind, opts.sizeId);
  const w = p.custom ? opts.custom.w : p.w;
  const h = p.custom ? opts.custom.h : p.h;
  if (!(w >= 15 && w <= 250 && h >= 10 && h <= 250)) throw new LayoutError('Choose a label between 15 x 10 mm and 250 x 250 mm.');
  if (p.sheet) {
    const s = p.sheet;
    const pg = PAGES[s.page];
    return { pageW: pg.w, pageH: pg.h, cols: s.cols, rows: s.rows, left: s.left, top: s.top, gapX: s.gapX, gapY: s.gapY, w, h, perPage: s.cols * s.rows, sheet: true, fold: false, hole: false };
  }
  const pg = PAGES[opts.page];
  const margin = 10, gap = opts.cutLines ? 3 : 0;
  const fit = (pw: number, ph: number) => ({
    pw, ph,
    cols: Math.floor((pw - 2 * margin + gap) / (w + gap)),
    rows: Math.floor((ph - 2 * margin + gap) / (h + gap)),
  });
  const portrait = fit(pg.w, pg.h), landscape = fit(pg.h, pg.w);
  let pick = portrait;
  if (opts.orientation === 'landscape') pick = landscape;
  else if (opts.orientation === 'auto' && landscape.cols * landscape.rows > portrait.cols * portrait.rows) pick = landscape;
  if (pick.cols < 1 || pick.rows < 1) throw new LayoutError('This label is bigger than the page. Choose a bigger page or a smaller label.');
  const gridW = pick.cols * w + (pick.cols - 1) * gap, gridH = pick.rows * h + (pick.rows - 1) * gap;
  return {
    pageW: pick.pw, pageH: pick.ph, cols: pick.cols, rows: pick.rows, left: (pick.pw - gridW) / 2, top: (pick.ph - gridH) / 2,
    gapX: gap, gapY: gap, w, h, perPage: pick.cols * pick.rows, sheet: false, fold: !!p.fold, hole: !!p.hole,
  };
}
