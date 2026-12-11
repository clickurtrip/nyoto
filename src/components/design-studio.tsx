'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlignCenter, AlignLeft, AlignRight, CheckCircle2, Copy, ImageUp, Loader2, Palette, Plus, Sparkles, Trash2, TriangleAlert } from 'lucide-react';
import { api } from '@/components/api-client';
import { Badge, Button, Card, CardHeader, Field, Input, ProgressBar, Select, Textarea } from '@/components/ui';
import { AiCardPanel, PlainCardPanel, UploadCardPanel, type AiPick, type UploadPick } from '@/components/ai-card-panel';
import { Modal } from '@/components/modal';
import { LiveCard } from '@/components/live-card';
import { toast } from '@/components/toast';
import type { FontKey, Layer } from '@/lib/types';

// Same words as BG_MISSING_MESSAGE in src/lib/imaging/designs.ts (that file is server only).
const BG_MISSING_TEXT =
  'The card picture for this event is missing on the server, so only the text shows. Tap "Change card" and upload your card picture again. If it is the same picture, your text stays where it is.';

type Design = { source: string; width: number; height: number; rev: number; layers: Layer[] };
type Gen = { status: 'idle' | 'running' | 'done' | 'error'; done: number; total: number; error: string | null };

const SWATCHES = ['#ffffff', '#fff0c9', '#f6dd95', '#e2b659', '#c2185b', '#7a1633', '#234a38', '#3b0a2e', '#1a1a1a'];

export function DesignStudio(props: {
  eventId: string;
  design: Design;
  sampleGuests: { id: string; name: string }[];
  totalGuests: number;
  stale: number;
  gen: Gen;
  templates: { key: string; name: string }[];
  aiEnabled: boolean;
  fonts: { key: string; label: string }[];
  tokens: { token: string; meaning: string }[];
  bgFile: string;
  /** The server could not find the card picture (an uploaded picture that is gone). */
  bgMissing?: boolean;
  guestVars: Record<string, Record<string, string>>;
  fontCss: string;
  families: Record<string, string>;
}) {
  const { eventId, templates, fonts, tokens } = props;
  const router = useRouter();
  const [layers, setLayers] = useState<Layer[]>(props.design.layers);
  const [rev, setRev] = useState(props.design.rev);
  const [sel, setSel] = useState<string | null>(props.design.layers.find((l) => l.id === 'guest')?.id ?? props.design.layers[0]?.id ?? null);
  const [guestId, setGuestId] = useState('sample');
  const [save, setSave] = useState<'saved' | 'dirty' | 'saving' | 'error'>('saved');
  const [changeOpen, setChangeOpen] = useState(false);
  const [gen, setGen] = useState<Gen>(props.gen);
  const [stale, setStale] = useState(props.stale);
  const W = props.design.width;
  const H = props.design.height;

  // Props change after router.refresh() (new template / upload): take the server's version.
  // Only react when the server really sends a different version. (Reacting to our own autosaves would reset the editor.)
  const lastPropRev = useRef(props.design.rev);
  const revRef = useRef(rev);
  revRef.current = rev;
  useEffect(() => {
    if (props.design.rev === lastPropRev.current) return;
    lastPropRev.current = props.design.rev;
    if (props.design.rev === revRef.current) return; // that is our own latest save
    setLayers(props.design.layers);
    setRev(props.design.rev);
    setSel(props.design.layers.find((l) => l.id === 'guest')?.id ?? props.design.layers[0]?.id ?? null);
  }, [props.design.rev, props.design.layers]);
  useEffect(() => setStale(props.stale), [props.stale]);

  // ----- autosave -----
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(layers);
  latest.current = layers;
  const persist = useCallback(async () => {
    setSave('saving');
    try {
      const r = await api<{ rev: number }>(`/api/events/${eventId}/design`, { method: 'PUT', json: { layers: latest.current } });
      setRev(r.rev);
      setSave('saved');
      setStale((s) => Math.max(s, props.totalGuests));
    } catch (e) {
      setSave('error');
      toast((e as Error).message, 'err');
    }
  }, [eventId, props.totalGuests]);
  const change = useCallback((next: Layer[]) => {
    setLayers(next);
    setSave('dirty');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(persist, 700);
  }, [persist]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const patch = (id: string, p: Partial<Layer>) => change(layers.map((l) => (l.id === id ? { ...l, ...p } : l)));
  const current = layers.find((l) => l.id === sel) ?? null;

  // ----- preview: the picture comes once, the text is drawn live in the browser -----
  const bgSrc = `/api/events/${eventId}/design/background?f=${encodeURIComponent(props.bgFile)}&w=1000`;
  const vars = props.guestVars[guestId] ?? props.guestVars.sample;
  // Why the card picture is not showing, in plain words (empty when it shows).
  const [bgErr, setBgErr] = useState(props.bgMissing ? BG_MISSING_TEXT : '');
  useEffect(() => setBgErr(props.bgMissing ? BG_MISSING_TEXT : ''), [props.bgMissing, bgSrc]);
  const onBgError = useCallback(() => {
    setBgErr('The card picture did not load. Refresh the page. If it still does not show, tap "Change card" and upload your card picture again.');
    fetch(bgSrc)
      .then((r) => (r.ok ? null : r.json()))
      .then((j: { error?: string } | null) => { if (j?.error) setBgErr(j.error); })
      .catch(() => {});
  }, [bgSrc]);
  const [exactOpen, setExactOpen] = useState(false);

  // ----- dragging -----
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; mode: 'move' | 'resize'; sx: number; sy: number; ox: number; oy: number; ow: number; oh: number } | null>(null);
  const startDrag = (e: React.PointerEvent, l: Layer, mode: 'move' | 'resize') => {
    e.preventDefault();
    e.stopPropagation();
    box.current?.setPointerCapture(e.pointerId);
    setSel(l.id);
    drag.current = { id: l.id, mode, sx: e.clientX, sy: e.clientY, ox: l.x, oy: l.y, ow: l.w, oh: l.h };
  };
  // One pointer handler for the whole card: the smallest box under the finger wins, so overlapping boxes never steal a click.
  const onSurfaceDown = (e: React.PointerEvent) => {
    if (!box.current) return;
    const r = box.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    const hits = latest.current.filter((l) => px >= l.x && px <= l.x + l.w && py >= l.y && py <= l.y + l.h).sort((a, b) => a.w * a.h - b.w * b.h);
    const cur = hits.find((l) => l.id === sel);
    // the selected box keeps priority only when the click is on its own resize corner
    if (cur) {
      const nearCorner = Math.abs(px - (cur.x + cur.w)) < (W * 0.03) && Math.abs(py - (cur.y + cur.h)) < (W * 0.03);
      if (nearCorner) return startDrag(e, cur, 'resize');
    }
    if (hits[0]) return startDrag(e, hits[0], 'move');
    setSel(null);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !box.current) return;
    const k = W / box.current.getBoundingClientRect().width;
    const dx = (e.clientX - d.sx) * k;
    const dy = (e.clientY - d.sy) * k;
    setLayers((ls) => ls.map((l) => (l.id !== d.id ? l : d.mode === 'move' ? { ...l, x: Math.round(d.ox + dx), y: Math.round(d.oy + dy) } : { ...l, w: Math.max(40, Math.round(d.ow + dx)), h: Math.max(24, Math.round(d.oh + dy)) })));
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    change(latest.current);
  };
  const onKey = (e: React.KeyboardEvent, l: Layer) => {
    const step = e.shiftKey ? 10 : 2;
    const m: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (m[e.key]) {
      e.preventDefault();
      patch(l.id, { x: l.x + m[e.key][0], y: l.y + m[e.key][1] });
    }
  };

  // ----- generating -----
  useEffect(() => {
    if (gen.status !== 'running') return;
    const t = setInterval(async () => {
      try {
        const s = await api<Gen & { stale: number }>(`/api/events/${eventId}/generate`);
        setGen(s);
        setStale(s.stale);
        if (s.status !== 'running') {
          clearInterval(t);
          if (s.status === 'done') toast(`Made ${s.done} invitation${s.done === 1 ? '' : 's'}`);
          if (s.status === 'error') toast(s.error || 'Some invitations could not be made', 'err');
          router.refresh();
        }
      } catch { /* keep polling */ }
    }, 900);
    return () => clearInterval(t);
  }, [gen.status, eventId, router]);

  async function make(mode: 'all' | 'stale') {
    if (save !== 'saved') await persist();
    try {
      const s = await api<Gen & { stale: number }>(`/api/events/${eventId}/generate`, { method: 'POST', json: { mode } });
      setGen(s);
    } catch (e) {
      toast((e as Error).message, 'err');
    }
  }

  const addLayer = () => {
    const id = Math.random().toString(36).slice(2, 9);
    const l: Layer = { id, label: 'Text', text: 'Your text', x: Math.round(W * 0.1), y: Math.round(H * 0.5), w: Math.round(W * 0.8), h: Math.round(H * 0.06), align: 'center', valign: 'middle', font: 'cormorant', size: Math.round(W * 0.035), weight: 600, color: '#ffffff' };
    change([...layers, l]);
    setSel(id);
  };

  const noGuests = props.totalGuests === 0;
  const running = gen.status === 'running';
  const needs = stale > 0 && props.totalGuests > 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,460px)_1fr]">
      {/* Preview + dragging surface */}
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Field label="Preview as" className="min-w-0 flex-1">
            <Select value={guestId} onChange={(e) => setGuestId(e.target.value)}>
              <option value="sample">Sample guest</option>
              {props.sampleGuests.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </Select>
          </Field>
        </div>
        {bgErr ? (
          <div role="alert" className="mb-3 flex flex-wrap items-start gap-2 rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <p className="min-w-0 flex-1">{bgErr}</p>
            <Button variant="outline" onClick={() => setChangeOpen(true)}><ImageUp className="size-4" /> Upload card picture</Button>
          </div>
        ) : null}
        <div className="relative select-none overflow-hidden rounded-xl border border-line bg-white shadow-[var(--shadow-lift)]" ref={box} style={{ aspectRatio: `${W} / ${H}`, touchAction: 'none', cursor: 'move' }} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerDown={onSurfaceDown}>
          <LiveCard layers={layers} W={W} H={H} bg={bgSrc} vars={vars} families={props.families} fontCss={props.fontCss} onBgError={onBgError} />
          {layers.map((l) => {
            const active = l.id === sel;
            return (
              <div
                key={l.id}
                role="button"
                tabIndex={0}
                aria-label={`${l.label}. Drag to move, arrow keys to nudge.`}
                onKeyDown={(e) => onKey(e, l)}
                onFocus={() => setSel(l.id)}
                className={`pointer-events-none absolute outline-none ${active ? 'border-2 border-rani bg-rani/10' : 'border border-dashed border-rani/25'}`}
                style={{ left: `${(l.x / W) * 100}%`, top: `${(l.y / H) * 100}%`, width: `${(l.w / W) * 100}%`, height: `${(l.h / H) * 100}%` }}
              >
                {active ? (
                  <span className="absolute -bottom-2 -right-2 size-4 rounded-full border-2 border-white bg-rani shadow" aria-hidden="true" />
                ) : null}
              </div>
            );
          })}
          {save === 'saving' ? <div className="pointer-events-none absolute right-2 top-2 rounded-full bg-night/80 p-1.5 text-white"><Loader2 className="size-4 animate-spin" /></div> : null}
        </div>
        <p className="mt-2 text-xs text-mute">Drag a box to move it. Drag its pink corner to resize. Long names shrink to fit the box.{' '}
          <button type="button" onClick={async () => { if (save !== 'saved') await persist(); setExactOpen(true); }} className="font-semibold text-rani underline-offset-2 hover:underline">See the exact finished card</button>
        </p>
        <Modal open={exactOpen} onClose={() => setExactOpen(false)} title="Exact finished card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/events/${eventId}/design/preview?guest=${guestId}&w=900&v=${rev}`} alt="Finished invitation preview" className="mx-auto w-full max-w-md rounded-lg border border-line" />
          <p className="mt-3 text-sm text-mute">This is made by the server, exactly like the invitations your guests get. The editor preview can differ by a hair in line spacing.</p>
        </Modal>
      </div>

      {/* Controls */}
      <div className="space-y-5">
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-semibold">
                {save === 'saved' ? <CheckCircle2 className="size-4 text-mehendi" /> : save === 'error' ? <TriangleAlert className="size-4 text-[#a3202a]" /> : <Loader2 className="size-4 animate-spin text-mute" />}
                {save === 'saved' ? 'All changes saved' : save === 'error' ? 'Could not save' : 'Saving…'}
              </div>
              <div className="mt-0.5 text-sm text-mute">
                {noGuests ? 'Add guests to make their invitations.' : needs ? `${stale} of ${props.totalGuests} invitations need to be made again.` : `All ${props.totalGuests} invitations are up to date.`}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setChangeOpen(true)}><Palette className="size-4" /> Change card</Button>
              {needs ? (
                <Button variant="accent" onClick={() => make('stale')} disabled={running || noGuests}><Sparkles className="size-4" /> Make {stale} invitation{stale === 1 ? '' : 's'}</Button>
              ) : (
                <Button variant="outline" onClick={() => make('all')} disabled={running || noGuests}>Make all again</Button>
              )}
            </div>
          </div>
          {running ? (
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-sm"><span className="font-medium">Making invitations…</span><span className="tabular text-mute">{gen.done} of {gen.total}</span></div>
              <ProgressBar value={gen.done} max={gen.total} />
            </div>
          ) : gen.status === 'error' ? <p className="mt-3 text-sm text-[#a3202a]">Some invitations could not be made: {gen.error}</p> : null}
        </Card>

        <Card>
          <CardHeader title="Text on the card" action={<Button size="sm" variant="outline" onClick={addLayer}><Plus className="size-4" /> Add text</Button>} />
          <ul className="max-h-56 divide-y divide-line overflow-y-auto">
            {layers.map((l) => (
              <li key={l.id}>
                <button onClick={() => setSel(l.id)} aria-pressed={sel === l.id} className={`flex w-full items-center gap-3 px-5 py-2.5 text-left text-sm ${sel === l.id ? 'bg-rani-soft/60' : 'hover:bg-[#faf3f7]'}`}>
                  <span className="w-28 shrink-0 font-semibold">{l.label}</span>
                  <span className="min-w-0 flex-1 truncate text-mute">{l.text.replace(/\n/g, ' ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        {current ? (
          <Card>
            <CardHeader
              title={`Edit: ${current.label}`}
              action={
                <div className="flex gap-1">
                  <button aria-label="Duplicate this text" title="Duplicate" onClick={() => { const id = Math.random().toString(36).slice(2, 9); change([...layers, { ...current, id, label: current.label + ' copy', y: current.y + 30 }]); setSel(id); }} className="grid size-9 place-items-center rounded-lg text-mute hover:bg-[#f1e7ee]"><Copy className="size-4" /></button>
                  <button aria-label="Delete this text" title="Delete" onClick={() => { change(layers.filter((l) => l.id !== current.id)); setSel(null); }} className="grid size-9 place-items-center rounded-lg text-mute hover:bg-[#fde7e9] hover:text-[#a3202a]"><Trash2 className="size-4" /></button>
                </div>
              }
            />
            <div className="space-y-4 p-5">
              <Field label="Text">
                <Textarea value={current.text} rows={2} onChange={(e) => patch(current.id, { text: e.target.value })} className="min-h-16" />
              </Field>
              <div className="flex flex-wrap gap-1.5">
                {tokens.slice(0, 7).map((t) => (
                  <button key={t.token} type="button" title={t.meaning} onClick={() => patch(current.id, { text: current.text + (current.text && !current.text.endsWith(' ') ? ' ' : '') + t.token })} className="rounded-full border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-rani-soft">
                    {t.token}
                  </button>
                ))}
                <span className="self-center text-xs text-mute">Tap to insert guest or event details</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Font">
                  <Select value={current.font} onChange={(e) => patch(current.id, { font: e.target.value as FontKey })}>
                    {fonts.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </Select>
                </Field>
                <Field label="Weight">
                  <Select value={current.weight} onChange={(e) => patch(current.id, { weight: Number(e.target.value) as Layer['weight'] })}>
                    <option value={400}>Regular</option><option value={500}>Medium</option><option value={600}>Semibold</option><option value={700}>Bold</option>
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-[1fr_auto] items-end gap-3">
                <Field label={`Size: ${current.size}`}>
                  <input type="range" min={14} max={Math.round(W * 0.2)} value={current.size} onChange={(e) => { const size = Number(e.target.value); patch(current.id, { size, h: Math.max(current.h, Math.round(size * 1.5)) }); }} className="w-full accent-[#d81b60]" />
                </Field>
                <label className="flex h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={!!current.italic} onChange={(e) => patch(current.id, { italic: e.target.checked })} className="size-4 accent-[#d81b60]" /> Italic</label>
              </div>
              <div>
                <span className="mb-1.5 block text-sm font-semibold">Colour</span>
                <div className="flex flex-wrap items-center gap-2">
                  {SWATCHES.map((c) => (
                    <button key={c} type="button" aria-label={`Colour ${c}`} onClick={() => patch(current.id, { color: c })} className={`size-8 rounded-full border-2 ${current.color.toLowerCase() === c ? 'border-rani' : 'border-line'}`} style={{ background: c }} />
                  ))}
                  <input aria-label="Custom colour" type="color" value={current.color} onChange={(e) => patch(current.id, { color: e.target.value })} className="size-8 cursor-pointer rounded-full border border-line bg-transparent p-0" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1.5 block text-sm font-semibold">Align</span>
                  <div className="inline-flex overflow-hidden rounded-xl border border-line">
                    {([['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]] as const).map(([a, Icon]) => (
                      <button key={a} type="button" aria-label={`Align ${a}`} aria-pressed={current.align === a} onClick={() => patch(current.id, { align: a })} className={`grid h-10 w-11 place-items-center ${current.align === a ? 'bg-night text-white' : 'bg-white hover:bg-[#f6eef3]'}`}><Icon className="size-4" /></button>
                    ))}
                  </div>
                </div>
                <Field label="Vertical">
                  <Select value={current.valign} onChange={(e) => patch(current.id, { valign: e.target.value as Layer['valign'] })}>
                    <option value="top">Top of box</option><option value="middle">Middle</option><option value="bottom">Bottom of box</option>
                  </Select>
                </Field>
              </div>
              <details className="rounded-xl border border-line px-3 py-2 text-sm">
                <summary className="cursor-pointer font-semibold">Fine tuning</summary>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(['x', 'y', 'w', 'h'] as const).map((k) => (
                    <Field key={k} label={{ x: 'Left', y: 'Top', w: 'Width', h: 'Height' }[k]}>
                      <Input type="number" value={current[k]} onChange={(e) => patch(current.id, { [k]: Number(e.target.value) || 0 })} />
                    </Field>
                  ))}
                  <Field label="Opacity %"><Input type="number" min={5} max={100} value={current.opacity ?? 100} onChange={(e) => patch(current.id, { opacity: Math.min(100, Math.max(5, Number(e.target.value) || 100)) })} /></Field>
                  <Field label="Letter gap"><Input type="number" min={-5} max={60} value={current.letterSpacing ?? 0} onChange={(e) => patch(current.id, { letterSpacing: Number(e.target.value) || 0 })} /></Field>
                  <Field label="Line gap"><Input type="number" min={-30} max={120} value={current.lineGap ?? 0} onChange={(e) => patch(current.id, { lineGap: Number(e.target.value) || 0 })} /></Field>
                </div>
              </details>
            </div>
          </Card>
        ) : (
          <Card className="p-6 text-center text-sm text-mute">Tap a line on the card, or choose one above, to change its text, font and colour.</Card>
        )}
      </div>

      <ChangeCardModal open={changeOpen} onClose={() => setChangeOpen(false)} eventId={eventId} templates={templates} aiEnabled={props.aiEnabled} isUpload={props.design.source === 'upload'} />
    </div>
  );
}

function ChangeCardModal({ open, onClose, eventId, templates, isUpload, aiEnabled }: { open: boolean; onClose: () => void; eventId: string; templates: { key: string; name: string }[]; isUpload: boolean; aiEnabled: boolean }) {
  const [aiPick, setAiPick] = useState<AiPick | null>(null);
  const [plainColor, setPlainColor] = useState<string | null>(null);
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [upPick, setUpPick] = useState<UploadPick | null>(null);
  const done = useMemo(() => () => { onClose(); router.refresh(); }, [onClose, router]);
  async function pick(key: string) {
    if (!confirm('Switching designs replaces the text layout on your card. Continue?')) return;
    setBusy(key);
    setErr(null);
    try {
      await api(`/api/events/${eventId}/design/template`, { method: 'POST', json: { key } });
      toast('Design changed. Make the invitations again to update your guests.');
      done();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  async function upload() {
    if (!upPick) return;
    setBusy('upload');
    setErr(null);
    try {
      const fd = new FormData();
      fd.append('file', upPick.file);
      fd.append('mode', upPick.mode);
      fd.append('panel', upPick.panel ? '1' : '0');
      const res = await fetch(`/api/events/${eventId}/design/upload`, { method: 'POST', body: fd });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Upload failed');
      toast(upPick.mode === 'complete' ? 'Card uploaded. Drag the name box to where the guest name should go.' : 'Card uploaded with the wedding details added.');
      done();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  async function usePlain() {
    if (!plainColor) return;
    if (!confirm('This replaces the card and its text layout. Continue?')) return;
    setBusy('plain');
    setErr(null);
    try {
      await api(`/api/events/${eventId}/design/plain`, { method: 'POST', json: { color: plainColor } });
      toast('Plain card applied. Make the invitations again to update your guests.');
      done();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  async function useAi() {
    if (!aiPick) return;
    if (!confirm('This replaces the card and its text layout. Continue?')) return;
    setBusy('ai');
    setErr(null);
    try {
      await api(`/api/events/${eventId}/design/ai`, { method: 'POST', json: { imageId: aiPick.id, tone: aiPick.tone, panel: aiPick.panel, mode: aiPick.mode } });
      toast('AI card applied. Make the invitations again to update your guests.');
      done();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Change your card" wide>
      <h3 className="mb-2 text-sm font-semibold">Plain colour card</h3>
      <div className="mb-6 rounded-2xl border border-line p-4">
        <PlainCardPanel color={plainColor} onColor={setPlainColor} />
        {plainColor ? (
          <Button type="button" variant="accent" className="mt-4" onClick={usePlain} disabled={busy === 'plain'}>
            {busy === 'plain' ? <Loader2 className="size-4 animate-spin" /> : null} Use this colour
          </Button>
        ) : null}
      </div>
      <h3 className="mb-2 text-sm font-semibold">Create a card with AI</h3>
      <div className="mb-6 rounded-2xl border border-line p-4">
        <AiCardPanel enabled={aiEnabled} picked={aiPick} onPick={setAiPick} />
        {aiPick ? (
          <Button type="button" variant="accent" className="mt-4" onClick={useAi} disabled={busy === 'ai'}>
            {busy === 'ai' ? <Loader2 className="size-4 animate-spin" /> : null} Use this picture
          </Button>
        ) : null}
      </div>
      <h3 className="mb-2 text-sm font-semibold">Use your own card</h3>
      <div className="mb-6 rounded-2xl border border-line p-4">
        <UploadCardPanel value={upPick} onChange={setUpPick} />
        {upPick ? (
          <Button type="button" variant="accent" className="mt-4" onClick={upload} disabled={busy === 'upload'}>
            {busy === 'upload' ? <Loader2 className="size-4 animate-spin" /> : <ImageUp className="size-4" />} {isUpload ? 'Replace my card' : 'Use this card'}
          </Button>
        ) : null}
      </div>
      <h3 className="mb-2 text-sm font-semibold">Or start from a design</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {templates.map((t) => (
          <button key={t.key} onClick={() => pick(t.key)} disabled={!!busy} className="relative overflow-hidden rounded-xl border border-line text-left transition hover:border-rani disabled:opacity-60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/templates/${t.key}/preview`} alt="" className="aspect-[3/4] w-full object-cover" loading="lazy" />
            <span className="block px-2.5 py-2 text-sm font-semibold">{t.name}</span>
            {busy === t.key ? <span className="absolute inset-0 grid place-items-center bg-white/70"><Loader2 className="size-6 animate-spin text-rani" /></span> : null}
          </button>
        ))}
      </div>
      {err ? <p role="alert" className="mt-4 rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">{err}</p> : null}
      <p className="mt-4 text-sm text-mute"><Badge tone="amber">Note</Badge> Changing the card means the invitations must be made again before you send.</p>
    </Modal>
  );
}
