import { DEFAULT_OPTIONS, DESIGNS, PAGES, COLORS, type LabelKind, type LabelOptions } from './types';
import { findPreset } from './presets';
import type { FontKey } from '../types';

const KINDS: LabelKind[] = ['address', 'seat', 'table', 'tag'];
const FONT_KEYS: FontKey[] = [
  'playfair', 'cormorant', 'greatvibes', 'dancing', 'poppins', 'notoserif', 'notosans',
  'cinzel', 'cinzeldeco', 'italiana', 'marcellus', 'playfairsc', 'cormorantsc', 'forum', 'yeseva',
  'allura', 'alexbrush', 'pinyon', 'parisienne', 'italianno', 'tangerine', 'rouge', 'petitformal', 'playball', 'monsieur', 'imperial',
];
const D = DEFAULT_OPTIONS;

const str = (v: unknown, max: number, d: string) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const num = (v: unknown, min: number, max: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};

/** Turns whatever the browser sent into safe label options. Unknown or out-of-range values fall back to the defaults. */
export function cleanOptions(raw: unknown): LabelOptions {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const kind: LabelKind = KINDS.includes(r.kind) ? r.kind : D.kind;
  const preset = findPreset(kind, str(r.sizeId, 40, ''));
  const color = r.color === 'event' || COLORS.some((c) => c.id === r.color) || /^#[0-9a-f]{6}$/i.test(String(r.color)) ? String(r.color) : D.color;
  return {
    kind,
    sizeId: preset.id,
    custom: { w: Math.round(num(r.custom?.w, 15, 250, 80) * 10) / 10, h: Math.round(num(r.custom?.h, 10, 250, 40) * 10) / 10 },
    page: r.page in PAGES ? r.page : D.page,
    orientation: ['auto', 'portrait', 'landscape'].includes(r.orientation) ? r.orientation : 'auto',
    design: DESIGNS.some((d) => d.id === r.design) ? r.design : D.design,
    color,
    font: FONT_KEYS.includes(r.font) ? r.font : D.font,
    who: ['all', 'offline', 'online', 'group'].includes(r.who) ? r.who : 'all',
    group: str(r.group, 80, ''),
    copies: Math.round(num(r.copies, 1, 10, 1)),
    start: Math.round(num(r.start, 1, 500, 1)),
    cutLines: bool(r.cutLines, D.cutLines),
    prefix: str(r.prefix, 40, ''),
    showGroup: bool(r.showGroup, D.showGroup),
    showAddress: bool(r.showAddress, D.showAddress),
    showQr: bool(r.showQr, D.showQr),
    welcome: str(r.welcome, 40, D.welcome),
    showTable: bool(r.showTable, D.showTable),
    showEventLine: bool(r.showEventLine, D.showEventLine),
    message: str(r.message, 140, D.message),
    showDate: bool(r.showDate, D.showDate),
  };
}
