import type { DesignId } from './types';

/** Label art, drawn in "label units" (1 unit = 0.1 mm) inside a W x H region. */
export type Deco = { svg: string; inset: number; align: 'center' | 'left'; topReserve: number };

const f = (n: number) => Math.round(n * 10) / 10;

function corner(c: number, color: string): string {
  // One corner ornament, drawn for the top-left and mirrored for the others.
  return `<g fill="none" stroke="${color}" stroke-width="${f(c * 0.022)}" stroke-linecap="round">
    <path d="M0,${f(c)} C0,${f(c * 0.42)} ${f(c * 0.42)},0 ${f(c)},0"/>
    <path d="M${f(c * 0.1)},${f(c * 0.62)} C${f(c * 0.1)},${f(c * 0.3)} ${f(c * 0.3)},${f(c * 0.1)} ${f(c * 0.62)},${f(c * 0.1)}"/>
  </g>
  <g fill="${color}">
    <circle cx="${f(c * 0.2)}" cy="${f(c * 0.2)}" r="${f(c * 0.06)}"/>
    <ellipse cx="${f(c * 0.42)}" cy="${f(c * 0.24)}" rx="${f(c * 0.1)}" ry="${f(c * 0.04)}" transform="rotate(-20 ${f(c * 0.42)} ${f(c * 0.24)})"/>
    <ellipse cx="${f(c * 0.24)}" cy="${f(c * 0.42)}" rx="${f(c * 0.1)}" ry="${f(c * 0.04)}" transform="rotate(-70 ${f(c * 0.24)} ${f(c * 0.42)})"/>
  </g>`;
}

function lotus(cx: number, cy: number, r: number, color: string): string {
  const petal = (a: number, len: number) =>
    `<ellipse cx="${f(cx)}" cy="${f(cy - len / 2)}" rx="${f(len * 0.2)}" ry="${f(len / 2)}" transform="rotate(${a} ${f(cx)} ${f(cy)})"/>`;
  return `<g fill="${color}" fill-opacity="0.85">${petal(-60, r * 0.8)}${petal(60, r * 0.8)}${petal(-30, r * 0.95)}${petal(30, r * 0.95)}${petal(0, r)}</g>
    <g stroke="${color}" stroke-width="${f(r * 0.05)}" stroke-linecap="round"><path d="M${f(cx - r * 1.5)},${f(cy)} H${f(cx - r * 0.7)}"/><path d="M${f(cx + r * 0.7)},${f(cy)} H${f(cx + r * 1.5)}"/></g>`;
}

export function deco(design: DesignId, W: number, H: number, color: string): Deco {
  const m = Math.min(W, H);
  const inset = Math.max(25, Math.min(60, m * 0.09));
  const b = inset * 0.5; // border position
  switch (design) {
    case 'classic':
      return {
        svg: `<rect x="${f(b)}" y="${f(b)}" width="${f(W - 2 * b)}" height="${f(H - 2 * b)}" rx="${f(b * 0.5)}" fill="none" stroke="${color}" stroke-width="${f(Math.max(3, m * 0.012))}"/>
              <rect x="${f(b + 9)}" y="${f(b + 9)}" width="${f(W - 2 * b - 18)}" height="${f(H - 2 * b - 18)}" rx="${f(b * 0.3)}" fill="none" stroke="${color}" stroke-width="1.2" stroke-opacity="0.7"/>`,
        inset: inset + 8, align: 'center', topReserve: 0,
      };
    case 'gold':
      return {
        svg: `<rect x="${f(b)}" y="${f(b)}" width="${f(W - 2 * b)}" height="${f(H - 2 * b)}" fill="none" stroke="${color}" stroke-width="${f(Math.max(4, m * 0.016))}"/>
              <rect x="${f(b + 10)}" y="${f(b + 10)}" width="${f(W - 2 * b - 20)}" height="${f(H - 2 * b - 20)}" fill="none" stroke="${color}" stroke-width="1.4"/>` +
          [[b + 10, b + 10], [W - b - 10, b + 10], [b + 10, H - b - 10], [W - b - 10, H - b - 10]]
            .map(([x, y]) => `<rect x="${f(x - 5)}" y="${f(y - 5)}" width="10" height="10" fill="${color}" transform="rotate(45 ${f(x)} ${f(y)})"/>`).join(''),
        inset: inset + 12, align: 'center', topReserve: 0,
      };
    case 'floral': {
      const c = Math.max(70, Math.min(170, m * 0.34));
      const at = (x: number, y: number, sx: number, sy: number) => `<g transform="translate(${f(x)} ${f(y)}) scale(${sx} ${sy})">${corner(c, color)}</g>`;
      const o = b * 0.6;
      return {
        svg: `<rect x="${f(o)}" y="${f(o)}" width="${f(W - 2 * o)}" height="${f(H - 2 * o)}" fill="none" stroke="${color}" stroke-width="1.2" stroke-opacity="0.55"/>` +
          at(o, o, 1, 1) + at(W - o, o, -1, 1) + at(o, H - o, 1, -1) + at(W - o, H - o, -1, -1),
        inset: inset + Math.min(c * 0.2, 28), align: 'center', topReserve: 0,
      };
    }
    case 'lotus': {
      const r = Math.max(32, Math.min(70, H * 0.13));
      const small = H < 260;
      return {
        svg: `<rect x="${f(b)}" y="${f(b)}" width="${f(W - 2 * b)}" height="${f(H - 2 * b)}" rx="${f(b)}" fill="none" stroke="${color}" stroke-width="${f(Math.max(2.5, m * 0.01))}"/>` +
          (small ? '' : lotus(W / 2, b + 6 + r, r, color)),
        inset: inset + 4, align: 'center', topReserve: small ? 0 : 2 * r + 22,
      };
    }
    case 'minimal':
      return {
        svg: `<rect x="${f(inset * 0.7)}" y="${f(inset * 0.8)}" width="${f(Math.max(5, m * 0.022))}" height="${f(H - inset * 1.6)}" fill="${color}"/>`,
        inset: inset + Math.max(18, m * 0.06), align: 'left', topReserve: 0,
      };
    default:
      return { svg: '', inset: inset * 0.7, align: 'center', topReserve: 0 };
  }
}
