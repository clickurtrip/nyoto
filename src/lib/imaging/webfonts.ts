import fs from 'node:fs';
import path from 'node:path';
import { FONT_DIR, FONTS, FONT_KEYS } from './fonts';

/** Small copies of the fonts for the browser (a few tens of KB each instead of several hundred). The server keeps using the full fonts. */
export const WEBFONT_DIR = path.join(path.dirname(FONT_DIR), 'webfonts');

const WEIGHTS: Record<string, number> = { Regular: 400, Medium: 500, SemiBold: 600, Bold: 700 };

/** Names of the bundled font files, for the font download route. */
export function fontFiles(): string[] {
  try { return fs.readdirSync(WEBFONT_DIR).filter((f) => f.endsWith('.woff2')); } catch { return []; }
}

/** @font-face rules for every bundled font, so the editor draws text with the very same fonts the server uses. */
export function fontFaceCss(): string {
  return fontFiles()
    .map((file) => {
      const m = /^([A-Za-z]+)_(\d+)([A-Za-z]+?)(_Italic)?\.woff2$/.exec(file);
      if (!m) return '';
      const family = m[1].replace(/([a-z])([A-Z])/g, '$1 $2');
      return `@font-face{font-family:"${family}";font-weight:${WEIGHTS[m[3]] ?? Number(m[2])};font-style:${m[4] ? 'italic' : 'normal'};font-display:block;src:url(/api/fonts/${file}) format("woff2")}`;
    })
    .join('\n');
}

/** CSS font-family lists in the same order the server uses, including the Indian-script fallbacks. */
export function fontFamilies(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of FONT_KEYS) out[k] = FONTS[k].families.split(',').map((f) => `"${f.trim()}"`).join(',') + `,${FONTS[k].style === 'sans' ? 'sans-serif' : 'serif'}`;
  return out;
}
