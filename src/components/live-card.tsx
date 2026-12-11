'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Layer } from '@/lib/types';

const fill = (t: string, vars: Record<string, string>) => t.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? '');
const MIN = 8; // smallest text size the server will shrink to, in card pixels

// Line spacing of the server's text engine, in multiples of the font size: the distance between two lines (pitch) and
// the height of a single line (one). Measured per font, for Latin text and for Indian-script text.
type Metric = { pitch: number; one: number };
const LATIN: Record<string, Metric> = {
  playfair: { pitch: 1.35, one: 0.99 }, cormorant: { pitch: 1.22, one: 1.03 }, greatvibes: { pitch: 1.27, one: 1.16 }, dancing: { pitch: 1.2, one: 1.0 },
  poppins: { pitch: 1.4, one: 1.04 }, notoserif: { pitch: 1.37, one: 1.02 }, notosans: { pitch: 1.37, one: 1.01 },
 cinzel: { pitch: 1.36, one: 0.73 },
 cinzeldeco: { pitch: 1.36, one: 1 },
 italiana: { pitch: 1.18, one: 1.01 },
 marcellus: { pitch: 1.26, one: 1 },
 playfairsc: { pitch: 1.35, one: 0.73 },
 cormorantsc: { pitch: 1.22, one: 0.64 },
 forum: { pitch: 1.11, one: 0.88 },
 yeseva: { pitch: 1.16, one: 0.93 },
 allura: { pitch: 1.25, one: 0.96 },
 alexbrush: { pitch: 1.26, one: 0.95 },
 pinyon: { pitch: 1.26, one: 1.17 },
 parisienne: { pitch: 1.37, one: 1.2 },
 italianno: { pitch: 1.25, one: 0.97 },
 tangerine: { pitch: 1, one: 1.01 },
 rouge: { pitch: 1.18, one: 1.02 },
 petitformal: { pitch: 1.26, one: 1.1 },
 playball: { pitch: 1.25, one: 0.99 },
 monsieur: { pitch: 1.57, one: 1.42 },
 imperial: { pitch: 1.21, one: 0.97 },
};
const INDIC: Record<string, Metric> = {
  playfair: { pitch: 1.56, one: 0.9 }, cormorant: { pitch: 1.56, one: 0.9 }, greatvibes: { pitch: 1.56, one: 0.9 }, dancing: { pitch: 1.56, one: 0.9 },
  poppins: { pitch: 1.4, one: 1.01 }, notoserif: { pitch: 1.56, one: 0.9 }, notosans: { pitch: 1.37, one: 0.91 },
};
const isIndic = (t: string) => /[^\u0000-\u024F\u2000-\u206F\u20A0-\u20CF]/.test(t);
const metricOf = (l: Layer, text: string) => (isIndic(text) ? INDIC[l.font] ?? INDIC.playfair : LATIN[l.font]) ?? LATIN.playfair;
// The browser puts a little more space above the first line than the server does. Lift the text by that much so the
// preview sits where the finished card will (measured against the server: full amount at the top, half in the middle).
const lift = (l: Layer, text: string, lines: number) => {
  const m = metricOf(l, text);
  const t = isIndic(text) ? (m.pitch > 1.5 ? 0.25 : 0.3) : 0.8 * (m.pitch - 1);
  return l.valign === 'top' ? t : l.valign === 'middle' && lines > 1 ? t / 2 : 0;
};

/**
 * The invitation as the editor shows it: the picture, with each line of text drawn live by the browser using the
 * same fonts as the server. Moving or changing a line shows at once, with no server round trip.
 */
export function LiveCard({ layers, W, H, bg, vars, families, fontCss, onBgError }: {
  layers: Layer[];
  W: number;
  H: number;
  bg: string;
  vars: Record<string, string>;
  families: Record<string, string>;
  fontCss: string;
  /** Called when the card picture does not load. */
  onBgError?: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [fontTick, setFontTick] = useState(0);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const read = () => setScale(el.clientWidth / W);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [W]);

  // Fonts arrive a moment after the first paint; measure again when they do.
  useEffect(() => {
    const f = typeof document !== 'undefined' ? document.fonts : undefined;
    if (!f) return;
    const bump = () => setFontTick((n) => n + 1);
    f.addEventListener?.('loadingdone', bump);
    f.ready?.then(bump).catch(() => {});
    return () => f.removeEventListener?.('loadingdone', bump);
  }, []);

  // Long text shrinks to fit its box, the same rule the server uses when it makes the real invitations.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !scale) return;
    for (const node of Array.from(el.querySelectorAll<HTMLElement>('[data-lt]'))) {
      const l = layers.find((x) => x.id === node.dataset.lt);
      const inner = node.firstElementChild as HTMLElement | null;
      if (!l || !inner) continue;
      let size = Math.max(MIN, l.size) * scale;
      node.style.fontSize = `${size}px`;
      const boxW = l.w * scale, boxH = l.h * scale;
      const m = metricOf(l, inner.textContent || '');
      const gap = (l.lineGap ?? 0) * scale;
      // The server measures the text block by the height of its first line plus the pitch of the rest.
      const blockH = () => {
        const lines = Math.max(1, Math.round(inner.scrollHeight / (m.pitch * size + gap)));
        return m.one * size + (lines - 1) * (m.pitch * size + gap);
      };
      for (let i = 0; i < 6; i++) {
        const w = inner.scrollWidth, h = blockH();
        if (w <= boxW + 1 && h <= boxH + 1) break;
        size = Math.max(MIN * scale, Math.floor(size * Math.min(boxW / w, boxH / h, 0.96)));
        node.style.fontSize = `${size}px`;
        if (size <= MIN * scale) break;
      }
      const lines = Math.max(1, Math.round(inner.scrollHeight / (m.pitch * size + gap)));
      inner.style.transform = `translateY(-${(lift(l, inner.textContent || '', lines) * size).toFixed(2)}px)`;
    }
  }, [layers, vars, scale, fontTick]);

  return (
    <div ref={root} className="absolute inset-0 overflow-hidden">
      <style>{fontCss}</style>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={bg} alt="" className="absolute inset-0 size-full" draggable={false} onError={onBgError} />
      {scale
        ? layers.map((l) => {
            const text = fill(l.text, vars).replace(/[ \t]+\n/g, '\n').trim();
            if (!text) return null;
            return (
              <div
                key={l.id}
                data-lt={l.id}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: `${(l.x / W) * 100}%`,
                  top: `${(l.y / H) * 100}%`,
                  width: `${(l.w / W) * 100}%`,
                  height: `${(l.h / H) * 100}%`,
                  display: 'flex',
                  alignItems: l.valign === 'top' ? 'flex-start' : l.valign === 'bottom' ? 'flex-end' : 'center',
                  fontFamily: families[l.font] ?? families.playfair,
                  fontSize: `${Math.max(MIN, l.size) * scale}px`,
                  fontWeight: l.weight,
                  fontSynthesisWeight: 'none',
                  fontStyle: l.italic ? 'italic' : 'normal',
                  color: l.color,
                  opacity: l.opacity != null ? l.opacity / 100 : 1,
                  letterSpacing: l.letterSpacing ? `${l.letterSpacing * scale}px` : undefined,
                  lineHeight: `calc(${metricOf(l, text).pitch}em + ${(l.lineGap ?? 0) * scale}px)`,
                  textAlign: l.align,
                  pointerEvents: 'none',
                }}
              >
                <div style={{ width: '100%', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{text}</div>
              </div>
            );
          })
        : null}
    </div>
  );
}
