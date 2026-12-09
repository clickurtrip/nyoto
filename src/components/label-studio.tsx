'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Loader2 } from 'lucide-react';
import { Button, Card, CardHeader, Field, Input, Select, inputClass } from '@/components/ui';
import { toast } from '@/components/toast';
import { DEFAULT_OPTIONS, COLORS, DESIGNS, PAGES, type LabelKind, type LabelOptions } from '@/lib/labels/types';
import { presetsFor, findPreset } from '@/lib/labels/presets';

const KINDS: { id: LabelKind; title: string; body: string }[] = [
  { id: 'address', title: 'Name labels', body: 'Stick on physical cards and envelopes' },
  { id: 'seat', title: 'Seat cards', body: 'Folded name cards for the tables' },
  { id: 'table', title: 'Table numbers', body: 'One big card per table' },
  { id: 'tag', title: 'Gift tags', body: 'For hampers, boxes and return gifts' },
];

const FONT_CHOICES: { id: LabelOptions['font']; label: string }[] = [
  { id: 'playfair', label: 'Playfair, classic serif' },
  { id: 'cormorant', label: 'Cormorant, elegant serif' },
  { id: 'notoserif', label: 'Noto Serif, clear for every language' },
  { id: 'poppins', label: 'Poppins, modern' },
  { id: 'notosans', label: 'Noto Sans, plain for every language' },
  { id: 'cinzel', label: 'Cinzel, royal capitals' },
  { id: 'cinzeldeco', label: 'Cinzel Decorative, royal and ornate' },
  { id: 'italiana', label: 'Italiana, refined and light' },
  { id: 'marcellus', label: 'Marcellus, graceful Roman' },
  { id: 'playfairsc', label: 'Playfair SC, small capitals' },
  { id: 'cormorantsc', label: 'Cormorant SC, elegant capitals' },
  { id: 'forum', label: 'Forum, classical' },
  { id: 'yeseva', label: 'Yeseva One, bold and regal' },
  { id: 'dancing', label: 'Dancing Script, casual script' },
  { id: 'greatvibes', label: 'Great Vibes, formal script' },
  { id: 'allura', label: 'Allura, flowing script' },
  { id: 'alexbrush', label: 'Alex Brush, brush script' },
  { id: 'pinyon', label: 'Pinyon Script, formal copperplate' },
  { id: 'parisienne', label: 'Parisienne, romantic script' },
  { id: 'italianno', label: 'Italianno, slim calligraphy' },
  { id: 'tangerine', label: 'Tangerine, delicate calligraphy' },
  { id: 'rouge', label: 'Rouge Script, vintage script' },
  { id: 'petitformal', label: 'Petit Formal Script, invitation style' },
  { id: 'playball', label: 'Playball, bold script' },
  { id: 'monsieur', label: 'Monsieur La Doulaise, grand flourish' },
  { id: 'imperial', label: 'Imperial Script, royal calligraphy' },
];

// A sensible starting size per kind
const FIRST_SIZE: Record<LabelKind, string> = { address: 'a4-24', seat: 'tent-100x60', table: 'tbl-a6', tag: 'tag-50x90' };

type Props = {
  eventId: string;
  groups: string[];
  counts: { all: number; online: number; offline: number; noAddress: number };
  unlocked: boolean;
  freePages: number;
};

const KEY = 'nyoto-label-options';

export function LabelStudio({ eventId, groups, counts, unlocked, freePages }: Props) {
  const [o, setO] = useState<LabelOptions>(DEFAULT_OPTIONS);
  const [page, setPage] = useState(0);
  const [img, setImg] = useState<string>('');
  const [meta, setMeta] = useState<{ pages: number; count: number; perPage: number } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [dl, setDl] = useState(false);
  const ready = useRef(false);
  const set = <K extends keyof LabelOptions>(k: K, v: LabelOptions[K]) => setO((p) => ({ ...p, [k]: v }));

  // Remember the last choices on this device
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`${KEY}:${eventId}`) || 'null');
      if (saved && typeof saved === 'object') setO({ ...DEFAULT_OPTIONS, ...saved, custom: { ...DEFAULT_OPTIONS.custom, ...(saved.custom || {}) } });
    } catch { /* storage may be blocked */ }
    ready.current = true;
  }, [eventId]);
  useEffect(() => {
    if (!ready.current) return;
    try { localStorage.setItem(`${KEY}:${eventId}`, JSON.stringify(o)); } catch { /* ignore */ }
  }, [o, eventId]);

  const chooseKind = (k: LabelKind) => {
    setPage(0);
    setO((p) => ({ ...p, kind: k, sizeId: FIRST_SIZE[k], prefix: '' }));
  };

  // Live preview, a moment after the last change
  useEffect(() => {
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const r = await fetch(`/api/events/${eventId}/labels/preview`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ options: o, page }), signal: ctl.signal,
        });
        if (!r.ok) {
          const j = await r.json().catch(() => ({}));
          setErr(j.error || 'Could not make the preview. Please try again.');
          setImg(''); setMeta(null);
        } else {
          const pages = Number(r.headers.get('x-label-pages') || 1);
          const got = Number(r.headers.get('x-label-page') || 0);
          setMeta({ pages, count: Number(r.headers.get('x-label-count') || 0), perPage: Number(r.headers.get('x-label-per-page') || 1) });
          if (got !== page) setPage(got);
          const url = URL.createObjectURL(await r.blob());
          setImg((old) => { if (old) URL.revokeObjectURL(old); return url; });
          setErr('');
        }
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setErr('Could not reach the server. Check your internet and try again.');
      } finally {
        if (!ctl.signal.aborted) setBusy(false);
      }
    }, 350);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [o, page, eventId]);

  const download = useCallback(async () => {
    setDl(true);
    try {
      const r = await fetch(`/api/events/${eventId}/labels/pdf`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ options: o }) });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        toast(j.error || 'Could not make the PDF. Please try again.');
        return;
      }
      const name = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') || '')?.[1] || 'labels.pdf';
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast('PDF ready. Print it at 100% (Actual size).');
    } catch {
      toast('Could not reach the server. Please try again.');
    } finally {
      setDl(false);
    }
  }, [eventId, o]);

  const presets = presetsFor(o.kind);
  const preset = findPreset(o.kind, o.sizeId);
  const grouped = presets.reduce<Record<string, typeof presets>>((a, p) => { (a[p.group] ||= []).push(p); return a; }, {});
  const onSheet = !!preset.sheet;
  const chip = (on: boolean) => `rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${on ? 'border-rani bg-rani-soft/60 text-night' : 'border-line bg-white text-ink hover:bg-[#f6eef3]'}`;
  const toggle = (k: 'showGroup' | 'showAddress' | 'showQr' | 'showTable' | 'showEventLine' | 'showDate' | 'cutLines', label: string, hint?: string) => (
    <label className="flex items-start gap-2.5 text-[15px]">
      <input type="checkbox" checked={o[k]} onChange={(e) => set(k, e.target.checked)} className="mt-1 size-4 accent-[#b0245f]" />
      <span>{label}{hint ? <span className="block text-sm text-mute">{hint}</span> : null}</span>
    </label>
  );

  const marked = meta && !unlocked && meta.pages > freePages;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="space-y-5">
        <Card>
          <CardHeader title="What do you want to print?" />
          <div className="grid gap-2.5 p-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {KINDS.map((k) => (
              <button key={k.id} type="button" onClick={() => chooseKind(k.id)} aria-pressed={o.kind === k.id}
                className={`rounded-xl border p-3.5 text-left ${o.kind === k.id ? 'border-rani bg-rani-soft/60' : 'border-line bg-white hover:bg-[#f6eef3]'}`}>
                <span className="block font-semibold">{k.title}</span>
                <span className="block text-sm text-mute">{k.body}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Size" hint={onSheet ? 'Matches ready-made sticker paper, so every label lands on its sticker.' : 'Printed on plain paper with cut lines.'} />
          <div className="space-y-4 p-5">
            <Field label={o.kind === 'address' ? 'Label size' : 'Card size'}>
              <Select value={o.sizeId} onChange={(e) => { set('sizeId', e.target.value); setPage(0); }}>
                {Object.entries(grouped).map(([g, ps]) => (
                  <optgroup key={g} label={g}>{ps.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</optgroup>
                ))}
              </Select>
            </Field>
            {preset.custom ? (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Width (mm)"><Input type="number" min={15} max={250} step={0.5} value={o.custom.w} onChange={(e) => set('custom', { ...o.custom, w: Number(e.target.value) })} /></Field>
                <Field label="Height (mm)"><Input type="number" min={10} max={250} step={0.5} value={o.custom.h} onChange={(e) => set('custom', { ...o.custom, h: Number(e.target.value) })} /></Field>
              </div>
            ) : null}
            {!onSheet ? (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Paper">
                  <Select value={o.page} onChange={(e) => set('page', e.target.value as LabelOptions['page'])}>
                    {Object.entries(PAGES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </Select>
                </Field>
                <Field label="Direction">
                  <Select value={o.orientation} onChange={(e) => set('orientation', e.target.value as LabelOptions['orientation'])}>
                    <option value="auto">Fit the most</option>
                    <option value="portrait">Upright</option>
                    <option value="landscape">Sideways</option>
                  </Select>
                </Field>
              </div>
            ) : null}
            {!onSheet ? toggle('cutLines', 'Print cut lines', o.kind === 'seat' ? 'Includes the fold line' : undefined) : null}
          </div>
        </Card>

        <Card>
          <CardHeader title={o.kind === 'table' ? 'Which tables?' : 'Who is it for?'} hint={o.kind === 'table' ? 'One card for each table number you gave your guests. Guests with no table number use their group name.' : undefined} />
          <div className="space-y-4 p-5">
            {o.kind !== 'table' ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {([['all', `Everyone (${counts.all})`], ['offline', `No WhatsApp number (${counts.offline})`], ['online', `Has WhatsApp number (${counts.online})`], ['group', 'One group']] as const).map(([k, l]) => (
                    <button key={k} type="button" aria-pressed={o.who === k} className={chip(o.who === k)} onClick={() => { set('who', k); setPage(0); }}>{l}</button>
                  ))}
                </div>
                {o.who === 'group' ? (
                  groups.length ? (
                    <Field label="Group">
                      <Select value={o.group} onChange={(e) => { set('group', e.target.value); setPage(0); }}>
                        <option value="">Choose a group</option>
                        {groups.map((g) => <option key={g} value={g}>{g}</option>)}
                      </Select>
                    </Field>
                  ) : <p className="text-sm text-mute">No groups yet. Add a group name to your guests first.</p>
                ) : null}
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Copies of each"><Input type="number" min={1} max={10} value={o.copies} onChange={(e) => set('copies', Number(e.target.value) || 1)} /></Field>
                  {onSheet ? <Field label="Start at label no." hint="To reuse a part-used sheet"><Input type="number" min={1} value={o.start} onChange={(e) => set('start', Number(e.target.value) || 1)} /></Field> : null}
                </div>
              </>
            ) : null}
          </div>
        </Card>

        <Card>
          <CardHeader title="Look" />
          <div className="space-y-4 p-5">
            <div>
              <div className="mb-2 text-sm font-medium">Border</div>
              <div className="flex flex-wrap gap-2">
                {DESIGNS.map((d) => <button key={d.id} type="button" aria-pressed={o.design === d.id} className={chip(o.design === d.id)} onClick={() => set('design', d.id)}>{d.label}</button>)}
              </div>
            </div>
            <div>
              <div className="mb-2 text-sm font-medium">Colour</div>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button key={c.id} type="button" aria-label={c.label} aria-pressed={o.color === c.id} title={c.label} onClick={() => set('color', c.id)}
                    className={`size-9 rounded-full border-2 ${o.color === c.id ? 'border-night ring-2 ring-white ring-inset' : 'border-transparent'}`} style={{ background: c.hex }} />
                ))}
                <button type="button" aria-pressed={o.color === 'event'} className={chip(o.color === 'event')} onClick={() => set('color', 'event')}>Match my card</button>
              </div>
            </div>
            <Field label="Lettering" hint="Hindi, Gujarati, Tamil and other Indian-language names print in a matching clear font automatically.">
              <Select value={o.font} onChange={(e) => set('font', e.target.value as LabelOptions['font'])}>
                {FONT_CHOICES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </Select>
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Words on the label" />
          <div className="space-y-3 p-5">
            {o.kind === 'address' ? (
              <>
                <Field label="Line above the name" hint="For example Shri or To. Leave empty for none."><Input value={o.prefix} maxLength={40} onChange={(e) => set('prefix', e.target.value)} /></Field>
                {toggle('showAddress', 'Print the address', counts.noAddress > 0 && counts.all > 0 ? `${counts.noAddress} of ${counts.all} guests have no address yet. Add them in the guest list.` : undefined)}
                {toggle('showGroup', 'Print the group, such as Family or Friends')}
                {toggle('showQr', 'Add a QR code to their invitation page', 'Guests with a phone camera can scan it from the paper card.')}
              </>
            ) : null}
            {o.kind === 'seat' ? (
              <>
                <Field label="Welcome line"><Input value={o.welcome} maxLength={40} onChange={(e) => set('welcome', e.target.value)} /></Field>
                {toggle('showTable', 'Print the table number')}
                {toggle('showEventLine', 'Print the couple names')}
              </>
            ) : null}
            {o.kind === 'table' ? (
              <>
                <Field label="Word above the number" hint="Table, Mesa, मेज़ and so on."><Input value={o.prefix} maxLength={40} placeholder="Table" onChange={(e) => set('prefix', e.target.value)} /></Field>
                {toggle('showEventLine', 'Print the couple names')}
              </>
            ) : null}
            {o.kind === 'tag' ? (
              <>
                <Field label="Line above the name"><Input value={o.prefix} maxLength={40} placeholder="For" onChange={(e) => set('prefix', e.target.value)} /></Field>
                <Field label="Message" hint="Up to 140 letters."><textarea rows={2} maxLength={140} value={o.message} onChange={(e) => set('message', e.target.value)} className={inputClass} /></Field>
                {toggle('showEventLine', 'Print the couple names')}
                {toggle('showDate', 'Print the wedding date')}
              </>
            ) : null}
          </div>
        </Card>
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <p className="font-semibold">Preview</p>
              <p className="text-sm text-mute" aria-live="polite">
                {meta ? `${meta.count} label${meta.count === 1 ? '' : 's'} · ${meta.perPage} per sheet · ${meta.pages} sheet${meta.pages === 1 ? '' : 's'}` : 'Getting your preview…'}
              </p>
            </div>
            <Button type="button" onClick={download} disabled={dl || !meta || meta.count === 0}>
              {dl ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Download PDF
            </Button>
          </div>
          <div className="p-5">
            <div className="relative mx-auto flex min-h-64 max-w-xl items-center justify-center rounded-xl bg-[#ece7ea] p-3">
              {img && !err ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={img} alt="Preview of the printed sheet" className={`max-h-[70vh] w-auto bg-white shadow-md transition-opacity ${busy ? 'opacity-60' : ''}`} />
              ) : err ? (
                <p role="alert" className="max-w-sm p-6 text-center text-[15px] font-medium text-[#a3202a]">{err}</p>
              ) : (
                <Loader2 className="size-6 animate-spin text-mute" />
              )}
              {busy && img ? <Loader2 className="absolute right-4 top-4 size-5 animate-spin text-mute" /> : null}
            </div>
            {meta && meta.pages > 1 ? (
              <div className="mt-3 flex items-center justify-center gap-3 text-sm">
                <Button type="button" variant="outline" size="sm" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous sheet"><ChevronLeft className="size-4" /></Button>
                <span>Sheet {page + 1} of {meta.pages}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => setPage((p) => Math.min(meta.pages - 1, p + 1))} disabled={page >= meta.pages - 1} aria-label="Next sheet"><ChevronRight className="size-4" /></Button>
              </div>
            ) : null}
            <div className="mt-4 space-y-1.5 text-sm text-mute">
              {unlocked ? <p>Your account is unlocked. Every sheet prints clean.</p> : marked ? (
                <p className="font-medium text-[#8a5a00]">The first {freePages} sheet{freePages === 1 ? ' is' : 's are'} free. The other {meta!.pages - freePages} carry a Nyoto Preview mark. Ask us to unlock labels for your account to print them clean.</p>
              ) : <p>The first {freePages} sheet{freePages === 1 ? ' is' : 's are'} free. Longer lists need labels unlocked.</p>}
              <p>When you print, choose Actual size or 100%, not Fit to page, so the labels line up.</p>
              {o.kind === 'seat' && preset.fold ? <p>Seat cards print flat and fold along the dotted line, so the name reads from both sides.</p> : null}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
