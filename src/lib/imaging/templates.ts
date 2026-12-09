import fs from 'node:fs/promises';
import path from 'node:path';
import { filePath } from '../db';
import type { Layer } from '../types';
import { getSharp } from './fonts';

export const CARD_W = 1080;
export const CARD_H = 1440;
const W = CARD_W;
const H = CARD_H;
const ART_VERSION = 1; // bump when the artwork below changes, so cached backgrounds are rebuilt

export type BuiltinTemplate = {
  key: string;
  name: string;
  blurb: string;
  swatch: [string, string];
  svg: () => string;
  layers: () => Layer[];
};

// ---------- small drawing helpers ----------

const petal = (rot: number, len: number, wid: number, fill: string, op: number) =>
  `<path transform="rotate(${rot})" d="M0 0 C ${-wid} ${-len * 0.35} ${-wid} ${-len * 0.8} 0 ${-len} C ${wid} ${-len * 0.8} ${wid} ${-len * 0.35} 0 0 Z" fill="${fill}" fill-opacity="${op}"/>`;

const lotus = (cx: number, cy: number, s: number, fill: string, op = 1) =>
  `<g transform="translate(${cx} ${cy}) scale(${s})">${[-72, -36, 0, 36, 72].map((r) => petal(r, 100, 26, fill, op)).join('')}</g>`;

const rosette = (cx: number, cy: number, r: number, n: number, fill: string, op: number) =>
  `<g transform="translate(${cx} ${cy})">${Array.from({ length: n }, (_, i) => petal((i * 360) / n, r, r * 0.2, fill, op)).join('')}<circle r="${r * 0.1}" fill="${fill}" fill-opacity="${op}"/></g>`;

const divider = (cx: number, y: number, half: number, stroke: string) =>
  `<g stroke="${stroke}" stroke-width="1.6" fill="none"><path d="M${cx - half} ${y} H${cx - 22}"/><path d="M${cx + 22} ${y} H${cx + half}"/></g>` +
  `<path d="M${cx} ${y - 9} L${cx + 9} ${y} L${cx} ${y + 9} L${cx - 9} ${y} Z" fill="${stroke}"/>`;

const corner = (x: number, y: number, sx: number, sy: number, stroke: string) =>
  `<g transform="translate(${x} ${y}) scale(${sx * 0.72} ${sy * 0.72})" fill="none" stroke="${stroke}" stroke-width="2">` +
  `<path d="M0 0 H110 M0 0 V110"/><path d="M26 26 H84 M26 26 V84" stroke-width="1.2"/>` +
  `<circle cx="26" cy="26" r="6" fill="${stroke}" stroke="none"/><path d="M0 130 A130 130 0 0 0 130 0" stroke-width="1.2"/></g>`;

const flower = (cx: number, cy: number, r: number, petalFill: string, centre: string) =>
  Array.from({ length: 5 }, (_, i) => {
    const a = (i * 72 - 90) * (Math.PI / 180);
    return `<circle cx="${(cx + Math.cos(a) * r * 0.85).toFixed(1)}" cy="${(cy + Math.sin(a) * r * 0.85).toFixed(1)}" r="${r * 0.62}" fill="${petalFill}"/>`;
  }).join('') + `<circle cx="${cx}" cy="${cy}" r="${r * 0.42}" fill="${centre}"/>`;

const branch = (x: number, y: number, rot: number, s: number, leaf: string, bloom: string, bloomCentre: string) => {
  let leaves = '';
  for (let t = 1; t <= 6; t++) {
    const ly = -t * 38;
    const lx = Math.sin(t * 0.9) * 14;
    leaves += `<ellipse cx="${(lx + 16).toFixed(1)}" cy="${ly}" rx="8" ry="24" transform="rotate(48 ${(lx + 16).toFixed(1)} ${ly})" fill="${leaf}" fill-opacity=".9"/>`;
    leaves += `<ellipse cx="${(lx - 16).toFixed(1)}" cy="${ly - 18}" rx="8" ry="24" transform="rotate(-48 ${(lx - 16).toFixed(1)} ${ly - 18})" fill="${leaf}" fill-opacity=".75"/>`;
  }
  return (
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">` +
    `<path d="M0 0 C 18 -80 -12 -170 14 -260" stroke="${leaf}" stroke-width="3.5" fill="none"/>` +
    leaves +
    flower(14, -272, 22, bloom, bloomCentre) +
    `</g>`
  );
};

function L(id: string, label: string, text: string, x: number, y: number, w: number, h: number, o: Partial<Layer> = {}): Layer {
  return { id, label, text, x, y, w, h, align: 'center', valign: 'middle', font: 'playfair', size: 40, weight: 400, color: '#ffffff', ...o };
}

const svgOpen = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;

// ---------- 1. Royal maroon & gold ----------

const royal: BuiltinTemplate = {
  key: 'royal',
  name: 'Royal Maroon',
  blurb: 'Deep maroon with gold, a classic for traditional weddings',
  swatch: ['#5a0f26', '#e2b659'],
  svg: () =>
    svgOpen +
    `<defs>
  <radialGradient id="bg" cx="50%" cy="36%" r="80%"><stop offset="0" stop-color="#7d1836"/><stop offset=".55" stop-color="#4f0d23"/><stop offset="1" stop-color="#28050f"/></radialGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e0a0"/><stop offset=".5" stop-color="#d9ac52"/><stop offset="1" stop-color="#b3832c"/></linearGradient>
  <pattern id="jaali" width="60" height="60" patternUnits="userSpaceOnUse"><circle cx="30" cy="30" r="2.2" fill="#f3d98a" fill-opacity=".10"/><path d="M30 8 L52 30 L30 52 L8 30 Z" fill="none" stroke="#f3d98a" stroke-opacity=".07" stroke-width="1.2"/></pattern>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#jaali)"/>` +
    rosette(0, H, 420, 18, '#f3d98a', 0.07) + rosette(W, H, 420, 18, '#f3d98a', 0.07) + rosette(W / 2, -40, 300, 18, '#f3d98a', 0.06) +
    `<rect x="34" y="34" width="${W - 68}" height="${H - 68}" fill="none" stroke="url(#gold)" stroke-width="3"/>
<rect x="52" y="52" width="${W - 104}" height="${H - 104}" fill="none" stroke="url(#gold)" stroke-width="1.2" stroke-opacity=".8"/>` +
    corner(52, 52, 1, 1, '#e8c775') + corner(W - 52, 52, -1, 1, '#e8c775') + corner(52, H - 52, 1, -1, '#e8c775') + corner(W - 52, H - 52, -1, -1, '#e8c775') +
    lotus(W / 2, 288, 0.34, 'url(#gold)', 0.95) +
    divider(W / 2, 596, 250, '#e2b659') +
    divider(W / 2, 858, 330, '#e2b659') +
    `<rect x="120" y="896" width="${W - 240}" height="404" rx="26" fill="#ffffff" fill-opacity=".05" stroke="url(#gold)" stroke-width="1.6"/>
<rect x="132" y="908" width="${W - 264}" height="380" rx="18" fill="none" stroke="#e8c775" stroke-opacity=".35" stroke-width="1"/>
</svg>`,
  layers: () => [
    L('ganesh', 'Blessing', '॥ श्री गणेशाय नमः ॥', 140, 78, 800, 60, { font: 'notoserif', size: 38, weight: 600, color: '#f3d98a' }),
    L('host', 'Host line', '{{host}}', 140, 150, 800, 70, { font: 'cormorant', size: 32, italic: true, weight: 500, color: '#f1e4c3' }),
    L('intro', 'Intro', 'request the pleasure of your company\nat the wedding of', 140, 318, 800, 100, { font: 'cormorant', size: 36, weight: 500, color: '#f1e4c3', lineGap: 6 }),
    L('couple', 'Couple names', '{{couple}}', 100, 410, 880, 180, { font: 'greatvibes', size: 124, color: '#f6dd95' }),
    L('date', 'Date', '{{dateLong}}', 140, 626, 800, 70, { font: 'playfair', size: 50, weight: 500, color: '#fff0c9' }),
    L('venue', 'Venue', '{{venue}}', 140, 706, 800, 60, { font: 'cormorant', size: 42, weight: 600, color: '#f1e4c3' }),
    L('city', 'City', '{{city}}', 140, 768, 800, 50, { font: 'cormorant', size: 34, weight: 500, color: '#e2b659' }),
    L('dear', 'Dear', 'Dear', 160, 930, 760, 50, { font: 'cormorant', size: 36, italic: true, color: '#e2b659' }),
    L('guest', 'Guest name', '{{name}}', 160, 990, 760, 150, { font: 'playfair', size: 74, weight: 700, color: '#ffffff' }),
    L('pax', 'Guest count', '{{paxText}}', 160, 1150, 760, 56, { font: 'cormorant', size: 40, weight: 600, color: '#f3d98a' }),
    L('note', 'Closing note', 'Your presence will make our celebration complete', 180, 1236, 720, 64, { font: 'cormorant', size: 32, italic: true, color: '#f1e4c3' }),
    L('rsvp', 'RSVP note', 'Please confirm using your personal invitation link', 140, 1326, 800, 40, { font: 'cormorant', size: 26, color: '#c9a45a', opacity: 90 }),
  ],
};

// ---------- 2. Ivory garden ----------

const ivory: BuiltinTemplate = {
  key: 'ivory',
  name: 'Ivory Garden',
  blurb: 'Soft ivory with green leaves and blush flowers',
  swatch: ['#f7efe0', '#2f5d46'],
  svg: () =>
    svgOpen +
    `<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f6ecd9"/></linearGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<circle cx="0" cy="0" r="360" fill="#f3c9cc" fill-opacity=".35"/><circle cx="${W}" cy="${H}" r="380" fill="#f3c9cc" fill-opacity=".30"/>
<rect x="40" y="40" width="${W - 80}" height="${H - 80}" fill="none" stroke="#2f5d46" stroke-width="2.4"/>
<rect x="58" y="58" width="${W - 116}" height="${H - 116}" fill="none" stroke="#b8924a" stroke-width="1.2"/>
<path d="M190 800 V540 A350 350 0 0 1 890 540 V800 Z" fill="#fffdf8" fill-opacity=".75" stroke="#2f5d46" stroke-width="2.6"/>
<path d="M208 782 V540 A332 332 0 0 1 872 540 V782 Z" fill="none" stroke="#b8924a" stroke-width="1.2"/>` +
    branch(104, 1040, -8, 0.98, '#4f7d5f', '#eab1b6', '#c9972f') + branch(W - 104, 1040, 8, 0.98, '#4f7d5f', '#eab1b6', '#c9972f') +
    branch(92, 820, -14, 0.72, '#6b9479', '#f1c4c7', '#c9972f') + branch(W - 92, 820, 14, 0.72, '#6b9479', '#f1c4c7', '#c9972f') +
    divider(W / 2, 832, 220, '#b8924a') +
    `<rect x="150" y="900" width="${W - 300}" height="400" rx="28" fill="#ffffff" fill-opacity=".7" stroke="#2f5d46" stroke-width="1.6"/>
</svg>`,
  layers: () => [
    L('ganesh', 'Blessing', '॥ श्री गणेशाय नमः ॥', 140, 82, 800, 56, { font: 'notoserif', size: 34, weight: 600, color: '#8a6a2c' }),
    L('host', 'Host line', '{{host}}', 140, 142, 800, 56, { font: 'cormorant', size: 30, italic: true, weight: 600, color: '#4a3b2a' }),
    L('intro', 'Intro', 'together with their families\ninvite you to the wedding of', 300, 330, 480, 90, { font: 'cormorant', size: 32, weight: 600, color: '#4a3b2a', lineGap: 4 }),
    L('couple', 'Couple names', '{{couple}}', 250, 430, 580, 170, { font: 'dancing', size: 104, weight: 700, color: '#234a38' }),
    L('date', 'Date', '{{dateLong}}', 230, 620, 620, 64, { font: 'playfair', size: 40, weight: 500, color: '#8a6a2c' }),
    L('venue', 'Venue', '{{venue}}', 230, 692, 620, 52, { font: 'cormorant', size: 38, weight: 700, color: '#234a38' }),
    L('city', 'City', '{{city}}', 230, 744, 620, 46, { font: 'cormorant', size: 32, weight: 600, color: '#4a3b2a' }),
    L('dear', 'Dear', 'Dear', 190, 925, 700, 46, { font: 'cormorant', size: 34, italic: true, weight: 600, color: '#8a6a2c' }),
    L('guest', 'Guest name', '{{name}}', 190, 980, 700, 150, { font: 'playfair', size: 70, weight: 700, color: '#234a38' }),
    L('pax', 'Guest count', '{{paxText}}', 190, 1140, 700, 54, { font: 'cormorant', size: 38, weight: 700, color: '#8a6a2c' }),
    L('note', 'Closing note', 'We would be delighted to celebrate with you', 200, 1220, 680, 60, { font: 'cormorant', size: 31, italic: true, weight: 600, color: '#4a3b2a' }),
    L('rsvp', 'RSVP note', 'Please confirm using your personal invitation link', 140, 1334, 800, 40, { font: 'cormorant', size: 26, weight: 600, color: '#6b5a3a' }),
  ],
};

// ---------- 3. Emerald night ----------

const emerald: BuiltinTemplate = {
  key: 'emerald',
  name: 'Emerald Night',
  blurb: 'Rich green and gold with a jaali medallion',
  swatch: ['#0c4a3e', '#d9ac52'],
  svg: () =>
    svgOpen +
    `<defs>
  <radialGradient id="bg" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#0f5c4d"/><stop offset=".6" stop-color="#083f35"/><stop offset="1" stop-color="#03211c"/></radialGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4dc98"/><stop offset=".5" stop-color="#d4a64a"/><stop offset="1" stop-color="#aa7a28"/></linearGradient>
  <pattern id="jaali" width="72" height="72" patternUnits="userSpaceOnUse"><path d="M36 6 L66 36 L36 66 L6 36 Z" fill="none" stroke="#e8c775" stroke-opacity=".11" stroke-width="1.4"/><circle cx="36" cy="36" r="9" fill="none" stroke="#e8c775" stroke-opacity=".10" stroke-width="1.2"/></pattern>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#jaali)"/>
<rect x="38" y="38" width="${W - 76}" height="${H - 76}" fill="none" stroke="url(#gold)" stroke-width="3"/>
<rect x="56" y="56" width="${W - 112}" height="${H - 112}" fill="none" stroke="url(#gold)" stroke-width="1.1" stroke-opacity=".75"/>` +
    corner(56, 56, 1, 1, '#e2bd69') + corner(W - 56, 56, -1, 1, '#e2bd69') + corner(56, H - 56, 1, -1, '#e2bd69') + corner(W - 56, H - 56, -1, -1, '#e2bd69') +
    rosette(W / 2, 560, 360, 28, '#e8c775', 0.13) +
    `<circle cx="${W / 2}" cy="560" r="318" fill="#04302a" fill-opacity=".88" stroke="url(#gold)" stroke-width="3"/>
<circle cx="${W / 2}" cy="560" r="300" fill="none" stroke="#e8c775" stroke-opacity=".5" stroke-width="1.2"/>` +
    divider(W / 2, 592, 170, '#d9ac52') +
    divider(W / 2, 900, 330, '#d9ac52') +
    `<rect x="130" y="936" width="${W - 260}" height="372" rx="26" fill="#000" fill-opacity=".22" stroke="url(#gold)" stroke-width="1.6"/>
</svg>`,
  layers: () => [
    L('ganesh', 'Blessing', '॥ श्री गणेशाय नमः ॥', 140, 78, 800, 56, { font: 'notoserif', size: 36, weight: 600, color: '#f1d78d' }),
    L('host', 'Host line', '{{host}}', 140, 142, 800, 60, { font: 'cormorant', size: 31, italic: true, weight: 500, color: '#e9ddbd' }),
    L('intro', 'Intro', 'invite you to celebrate\nthe wedding of', 330, 388, 420, 84, { font: 'cormorant', size: 30, weight: 500, color: '#e9ddbd', lineGap: 4 }),
    L('couple', 'Couple names', '{{couple}}', 280, 470, 520, 128, { font: 'greatvibes', size: 90, color: '#f4dc98' }),
    L('date', 'Date', '{{dateLong}}', 260, 614, 560, 54, { font: 'playfair', size: 34, weight: 500, color: '#fff0c9' }),
    L('venue', 'Venue', '{{venue}}', 260, 672, 560, 44, { font: 'cormorant', size: 32, weight: 600, color: '#e9ddbd' }),
    L('city', 'City', '{{city}}', 260, 716, 560, 40, { font: 'cormorant', size: 28, weight: 500, color: '#d9ac52' }),
    L('dear', 'Dear', 'Dear', 170, 960, 740, 46, { font: 'cormorant', size: 34, italic: true, color: '#d9ac52' }),
    L('guest', 'Guest name', '{{name}}', 170, 1014, 740, 150, { font: 'playfair', size: 70, weight: 700, color: '#ffffff' }),
    L('pax', 'Guest count', '{{paxText}}', 170, 1172, 740, 52, { font: 'cormorant', size: 38, weight: 600, color: '#f4dc98' }),
    L('note', 'Closing note', 'Your presence will make our celebration complete', 190, 1244, 700, 60, { font: 'cormorant', size: 30, italic: true, color: '#e9ddbd' }),
    L('rsvp', 'RSVP note', 'Please confirm using your personal invitation link', 140, 1338, 800, 40, { font: 'cormorant', size: 26, color: '#c4a35a', opacity: 90 }),
  ],
};

// ---------- 4. Rani pink (modern) ----------

const rani: BuiltinTemplate = {
  key: 'rani',
  name: 'Rani Pink',
  blurb: 'Bold pink and marigold, modern and festive',
  swatch: ['#d81b60', '#ffb020'],
  svg: () =>
    svgOpen +
    `<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ec2a77"/><stop offset="1" stop-color="#8a1252"/></linearGradient>
  <pattern id="dots" width="36" height="36" patternUnits="userSpaceOnUse"><circle cx="18" cy="18" r="2.4" fill="#ffffff" fill-opacity=".14"/></pattern>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#dots)"/>
<circle cx="${W / 2}" cy="430" r="250" fill="#ffb020"/>
<circle cx="${W / 2}" cy="430" r="280" fill="none" stroke="#ffb020" stroke-width="3" stroke-dasharray="3 12" stroke-linecap="round"/>
<path d="M90 1350 V700 A450 450 0 0 1 990 700 V1350 Z" fill="#fff8f1"/>
<path d="M110 1330 V700 A430 430 0 0 1 970 700 V1330" fill="none" stroke="#ffb020" stroke-width="2.4" stroke-dasharray="2 10" stroke-linecap="round"/>
<rect x="150" y="920" width="${W - 300}" height="370" rx="30" fill="#fde4ee"/>` +
    divider(W / 2, 862, 230, '#d81b60') +
    `</svg>`,
  layers: () => [
    L('ganesh', 'Blessing', '॥ श्री गणेशाय नमः ॥', 240, 56, 600, 52, { font: 'notoserif', size: 32, weight: 600, color: '#ffe3a3' }),
    L('host', 'Host line', '{{host}}', 140, 108, 800, 50, { font: 'poppins', size: 22, weight: 500, color: '#ffe9f2' }),
    L('intro', 'Intro', 'Together with our families\nwe invite you to the wedding of', 240, 330, 600, 90, { font: 'poppins', size: 24, weight: 500, color: '#5a1040', lineGap: 4 }),
    L('couple', 'Couple names', '{{couple}}', 190, 428, 700, 170, { font: 'greatvibes', size: 112, color: '#c2185b' }),
    L('date', 'Date', '{{dateLong}}', 190, 618, 700, 60, { font: 'poppins', size: 34, weight: 600, color: '#3b0a2e' }),
    L('venue', 'Venue', '{{venue}}', 190, 686, 700, 52, { font: 'poppins', size: 30, weight: 500, color: '#3b0a2e' }),
    L('city', 'City', '{{city}}', 190, 738, 700, 44, { font: 'poppins', size: 26, weight: 500, color: '#c2185b' }),
    L('dear', 'Dear', 'Dear', 190, 944, 700, 44, { font: 'poppins', size: 26, weight: 500, color: '#c2185b' }),
    L('guest', 'Guest name', '{{name}}', 190, 996, 700, 140, { font: 'playfair', size: 64, weight: 700, color: '#3b0a2e' }),
    L('pax', 'Guest count', '{{paxText}}', 190, 1146, 700, 48, { font: 'poppins', size: 30, weight: 600, color: '#c2185b' }),
    L('note', 'Closing note', 'Your presence will make our celebration complete', 210, 1212, 660, 60, { font: 'poppins', size: 23, weight: 400, color: '#5a1040' }),
    L('rsvp', 'RSVP note', 'Please confirm using your personal invitation link', 140, 1352, 800, 40, { font: 'poppins', size: 20, weight: 400, color: '#ffe9f2' }),
  ],
};

export const BUILTIN_TEMPLATES: BuiltinTemplate[] = [royal, ivory, emerald, rani];

export function getTemplate(key: string): BuiltinTemplate | undefined {
  return BUILTIN_TEMPLATES.find((t) => t.key === key);
}

/** Path (relative to DATA_DIR/files) of the rendered background for a built-in template. */
export function templateBgRel(key: string): string {
  return `_templates/${key}-v${ART_VERSION}.png`;
}

export async function ensureTemplateBg(key: string): Promise<string> {
  const t = getTemplate(key);
  if (!t) throw new Error('Unknown template');
  const rel = templateBgRel(key);
  const full = filePath(rel);
  try {
    await fs.access(full);
  } catch {
    const sharp = await getSharp();
    await fs.mkdir(path.dirname(full), { recursive: true });
    await sharp(Buffer.from(t.svg())).png().toFile(full);
  }
  return rel;
}
