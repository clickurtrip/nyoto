import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '../db';
import type { FontKey } from '../types';

export const FONT_DIR = path.join(process.cwd(), 'assets', 'fonts');

const SCRIPT_FALLBACK_SERIF =
  'Noto Serif Devanagari,Noto Serif Gujarati,Noto Sans Bengali,Noto Sans Tamil,Noto Sans Telugu,Noto Sans Kannada,Noto Sans Malayalam,Noto Sans Gurmukhi';
const SCRIPT_FALLBACK_SANS =
  'Noto Sans Devanagari,Noto Sans Gujarati,Noto Sans Bengali,Noto Sans Tamil,Noto Sans Telugu,Noto Sans Kannada,Noto Sans Malayalam,Noto Sans Gurmukhi';

export const FONTS: Record<FontKey, { label: string; families: string; style: string }> = {
  playfair: { label: 'Playfair Display (classic serif)', families: `Playfair Display,${SCRIPT_FALLBACK_SERIF}`, style: 'serif' },
  cormorant: { label: 'Cormorant Garamond (elegant serif)', families: `Cormorant Garamond,${SCRIPT_FALLBACK_SERIF}`, style: 'serif' },
  greatvibes: { label: 'Great Vibes (script)', families: `Great Vibes,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  dancing: { label: 'Dancing Script (casual script)', families: `Dancing Script,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  poppins: { label: 'Poppins (modern sans)', families: `Poppins,${SCRIPT_FALLBACK_SANS}`, style: 'sans' },
  notoserif: { label: 'Noto Serif (clear, all scripts)', families: `Noto Serif,${SCRIPT_FALLBACK_SERIF}`, style: 'serif' },
  notosans: { label: 'Noto Sans (clear, all scripts)', families: `Noto Sans,${SCRIPT_FALLBACK_SANS}`, style: 'sans' },
  cinzel: { label: 'Cinzel (royal capitals)', families: `Cinzel,${SCRIPT_FALLBACK_SERIF}`, style: 'serif' },
  cinzeldeco: { label: 'Cinzel Decorative (royal, ornate)', families: `Cinzel Decorative,${SCRIPT_FALLBACK_SERIF}`, style: 'serif' },
  italiana: { label: 'Italiana (refined, light)', families: `Italiana,${SCRIPT_FALLBACK_SERIF}`, style: 'serif' },
  marcellus: { label: 'Marcellus (graceful Roman)', families: `Marcellus,${SCRIPT_FALLBACK_SERIF}`, style: 'serif' },
  playfairsc: { label: 'Playfair Display SC (small capitals)', families: `Playfair Display SC,${SCRIPT_FALLBACK_SERIF}`, style: 'serif' },
  cormorantsc: { label: 'Cormorant SC (elegant capitals)', families: `Cormorant SC,${SCRIPT_FALLBACK_SERIF}`, style: 'serif' },
  forum: { label: 'Forum (classical)', families: `Forum,${SCRIPT_FALLBACK_SERIF}`, style: 'serif' },
  yeseva: { label: 'Yeseva One (bold, regal)', families: `Yeseva One,${SCRIPT_FALLBACK_SERIF}`, style: 'serif' },
  allura: { label: 'Allura (flowing cursive)', families: `Allura,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  alexbrush: { label: 'Alex Brush (brush cursive)', families: `Alex Brush,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  pinyon: { label: 'Pinyon Script (formal copperplate)', families: `Pinyon Script,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  parisienne: { label: 'Parisienne (romantic cursive)', families: `Parisienne,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  italianno: { label: 'Italianno (slim calligraphy)', families: `Italianno,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  tangerine: { label: 'Tangerine (delicate calligraphy)', families: `Tangerine,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  rouge: { label: 'Rouge Script (vintage cursive)', families: `Rouge Script,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  petitformal: { label: 'Petit Formal Script (invitation)', families: `Petit Formal Script,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  playball: { label: 'Playball (bold cursive)', families: `Playball,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  monsieur: { label: 'Monsieur La Doulaise (grand flourish)', families: `Monsieur La Doulaise,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
  imperial: { label: 'Imperial Script (royal calligraphy)', families: `Imperial Script,${SCRIPT_FALLBACK_SERIF}`, style: 'script' },
};

export const FONT_KEYS = Object.keys(FONTS) as FontKey[];

type SharpFn = typeof import('sharp').default;
let sharpPromise: Promise<SharpFn> | null = null;

/**
 * Returns sharp, after pointing fontconfig at the bundled fonts.
 * The server does not need any fonts installed, and Indian scripts shape correctly.
 */
export function getSharp(): Promise<SharpFn> {
  if (!sharpPromise) {
    const dir = path.join(DATA_DIR, 'fontconfig');
    fs.mkdirSync(path.join(dir, 'cache'), { recursive: true });
    const conf = path.join(dir, 'fonts.conf');
    fs.writeFileSync(
      conf,
      `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig>\n  <dir>${FONT_DIR}</dir>\n  <cachedir>${path.join(dir, 'cache')}</cachedir>\n</fontconfig>\n`,
    );
    process.env.FONTCONFIG_FILE = conf;
    sharpPromise = import('sharp').then((m) => (m.default ?? m) as unknown as SharpFn);
  }
  return sharpPromise;
}
