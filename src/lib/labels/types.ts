import type { FontKey } from '../types';

export type LabelKind = 'address' | 'seat' | 'table' | 'tag';
export type PageId = 'a4' | 'a3' | 'a5' | 'letter';
export type DesignId = 'classic' | 'floral' | 'gold' | 'minimal' | 'lotus' | 'plain';
export type WhoId = 'all' | 'offline' | 'online' | 'group';

export const PAGES: Record<PageId, { label: string; w: number; h: number }> = {
  a4: { label: 'A4 (210 x 297 mm)', w: 210, h: 297 },
  a3: { label: 'A3 (297 x 420 mm)', w: 297, h: 420 },
  a5: { label: 'A5 (148 x 210 mm)', w: 148, h: 210 },
  letter: { label: 'Letter (8.5 x 11 in)', w: 215.9, h: 279.4 },
};

export const DESIGNS: { id: DesignId; label: string }[] = [
  { id: 'classic', label: 'Classic border' },
  { id: 'floral', label: 'Floral corners' },
  { id: 'gold', label: 'Gold frame' },
  { id: 'lotus', label: 'Lotus' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'plain', label: 'Plain, text only' },
];

export const COLORS: { id: string; label: string; hex: string }[] = [
  { id: 'maroon', label: 'Maroon', hex: '#7a1f3d' },
  { id: 'gold', label: 'Gold', hex: '#a9791f' },
  { id: 'emerald', label: 'Emerald', hex: '#1f6b52' },
  { id: 'navy', label: 'Navy', hex: '#1f3a5f' },
  { id: 'rose', label: 'Rose', hex: '#c2185b' },
  { id: 'charcoal', label: 'Black', hex: '#222222' },
];

export type LabelOptions = {
  kind: LabelKind;
  sizeId: string;
  custom: { w: number; h: number };
  page: PageId;
  orientation: 'auto' | 'portrait' | 'landscape';
  design: DesignId;
  color: string; // '#rrggbb' or 'event' (taken from the event's card design)
  font: FontKey;
  // who
  who: WhoId;
  group: string;
  copies: number;
  start: number; // first position used on the first sheet (1 = top left)
  cutLines: boolean;
  // address / name labels
  prefix: string;
  showGroup: boolean;
  showAddress: boolean;
  showQr: boolean;
  // seat cards
  welcome: string;
  showTable: boolean;
  showEventLine: boolean;
  // gift tags
  message: string;
  showDate: boolean;
};

export const DEFAULT_OPTIONS: LabelOptions = {
  kind: 'address', sizeId: 'a4-24', custom: { w: 80, h: 40 }, page: 'a4', orientation: 'auto',
  design: 'classic', color: 'maroon', font: 'playfair',
  who: 'all', group: '', copies: 1, start: 1, cutLines: true,
  prefix: '', showGroup: false, showAddress: true, showQr: false,
  welcome: 'Welcome', showTable: true, showEventLine: true,
  message: 'With love and blessings', showDate: true,
};

export type LabelItem = { name: string; group: string | null; address: string | null; table: string | null; pax: number; family: boolean; token: string };
