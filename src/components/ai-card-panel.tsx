'use client';
import { useMemo, useState } from 'react';
import { Check, ImageUp, Loader2, Sparkles } from 'lucide-react';
import { AI_STYLE_LIST } from '@/lib/ai-styles';
import { Button, Input } from '@/components/ui';

export type CardMode = 'complete' | 'background';
export type AiPick = { id: string; url: string; tone: 'auto' | 'light' | 'dark'; panel: boolean; mode: CardMode };

const SWATCHES = ['#fff8ec', '#ffffff', '#fbe9ee', '#e8f1e6', '#e6eef8', '#f3e8d4', '#6b1a3d', '#14213d', '#0f3d33', '#1a1a1a'];

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-11 rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold transition-colors ${on ? 'border-rani bg-rani-soft/60' : 'border-line bg-white hover:bg-[#faf3f7]'}`}>
      {children}
    </button>
  );
}

/** The question to answer first: does the picture already show everything, or is it only a background? */
export function CardModeChoice({ mode, onMode, what }: { mode: CardMode; onMode: (m: CardMode) => void; what: string }) {
  const opts: [CardMode, string, string][] = [
    ['complete', `${what} is a finished invitation`, 'It already shows the names, date, time and venue. We add only each guest\'s name and "With Family" or the number of guests, in a spot you can move.'],
    ['background', `${what} is only a background`, 'We add the couple\'s names, date, time and venue for you. You can edit, move or delete any line.'],
  ];
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{what}: finished invitation or only a background?</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {opts.map(([k, title, hint]) => (
          <button key={k} type="button" aria-pressed={mode === k} onClick={() => onMode(k)}
            className={`rounded-xl border-2 p-3 text-left transition-colors ${mode === k ? 'border-rani bg-rani-soft/60' : 'border-line bg-white hover:bg-[#faf3f7]'}`}>
            <span className="block text-sm font-semibold">{title}</span>
            <span className="mt-0.5 block text-xs text-mute">{hint}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export type UploadPick = { file: File; mode: CardMode; panel: boolean };

/** Choose your own card image and say whether it is finished or only a background. */
export function UploadCardPanel({ value, onChange }: { value: UploadPick | null; onChange: (v: UploadPick | null) => void }) {
  const [mode, setMode] = useState<CardMode>(value?.mode ?? 'complete');
  const [panel, setPanel] = useState(value?.panel ?? false);
  const preview = useMemo(() => (value ? URL.createObjectURL(value.file) : null), [value?.file]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (m: CardMode, p: boolean) => { setMode(m); setPanel(p); if (value) onChange({ ...value, mode: m, panel: p }); };
  return (
    <div className="space-y-5">
      <CardModeChoice mode={mode} onMode={(m) => set(m, panel)} what="Your image" />
      {mode === 'background' ? (
        <Check2 checked={panel} onChange={(v) => set(mode, v)} title="Soft panel behind the text" hint="Helps the words stay readable on a busy picture." />
      ) : (
        <p className="text-sm text-mute">Leave a clear space for the guest's name. After this you can drag the name box to the right place.</p>
      )}
      <label className="flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed border-[#d9c4d3] bg-[#fcf6fa] p-4 hover:border-rani">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Your card" className="h-24 w-16 shrink-0 rounded-lg border border-line object-cover" />
        ) : (
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-rani-soft text-rani"><ImageUp className="size-6" /></span>
        )}
        <span>
          <span className="block font-semibold">{value ? value.file.name : 'Choose your card (JPG or PNG)'}</span>
          <span className="block text-sm text-mute">{value ? 'Tap to choose a different image.' : 'Any size. Portrait cards work best for WhatsApp.'}</span>
        </span>
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onChange({ file: f, mode, panel }); }} />
      </label>
    </div>
  );
}

function Check2({ checked, onChange, title, hint }: { checked: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-white p-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-4 accent-[#b0245f]" />
      <span><span className="block text-sm font-semibold">{title}</span><span className="block text-xs text-mute">{hint}</span></span>
    </label>
  );
}

/** Describe any card in your own words (or start from a style) and pick from the AI-drawn backgrounds. Names are added by the app. */
export function AiCardPanel({ enabled, accountOff, picked, onPick }: { enabled: boolean; accountOff?: boolean; picked: AiPick | null; onPick: (p: AiPick | null) => void }) {
  const [mode, setMode] = useState<CardMode>('background');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<string | null>(null);
  const [tone, setTone] = useState<'auto' | 'light' | 'dark'>('auto');
  const [colors, setColors] = useState('');
  const [keepCentreClear, setKeepCentreClear] = useState(true);
  const [panel, setPanel] = useState(true);
  const [count, setCount] = useState(2);
  const [quality, setQuality] = useState<'low' | 'medium' | 'high'>('medium');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [images, setImages] = useState<{ id: string; url: string }[]>([]);

  if (!enabled && accountOff) {
    return (
      <div className="rounded-2xl border border-dashed border-[#d9c4d3] bg-[#fcf6fa] p-5 text-sm">
        <p className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 text-rani" /> AI cards are not switched on for your account</p>
        <p className="mt-1 text-mute">Ask the person who gave you this login to enable them. Until then, pick a ready-made design, a plain card, or upload your own card.</p>
      </div>
    );
  }
  if (!enabled) {
    return (
      <div className="rounded-2xl border border-dashed border-[#d9c4d3] bg-[#fcf6fa] p-5 text-sm">
        <p className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 text-rani" /> AI cards are not switched on yet</p>
        <p className="mt-1 text-mute">
          To turn them on, add your OpenAI key as <code className="rounded bg-white px-1.5 py-0.5">OPENAI_API_KEY</code> in the server settings and restart. Until then, pick a ready-made design, a plain card, or upload your own card later.
        </p>
      </div>
    );
  }

  const canMake = !!(prompt.trim() || style || colors.trim());

  async function generate() {
    setBusy(true);
    setErr('');
    setImages([]);
    onPick(null);
    try {
      const res = await fetch('/api/ai/background', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim() || undefined, style: style || undefined, tone, colors: colors.trim() || undefined, keepCentreClear, count, quality, mode: mode === 'complete' ? 'complete' : 'artwork' }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Could not make the pictures. Try again.');
      setImages(j.images);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <CardModeChoice mode={mode} onMode={setMode} what="The AI picture" />
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">Describe your card</span>
        <textarea value={prompt} maxLength={2000} rows={4} onChange={(e) => setPrompt(e.target.value)}
          placeholder={mode === 'complete' ? 'Describe the whole invitation, including the wording, names, date and venue you want on it. Example: Nikah invitation for Anam and Nomaan, 30 October 2026, Grand Palace Mumbai, emerald and gold Islamic design.' : 'Write it your way. For example: an Islamic geometric border in deep emerald and gold, with a crescent and lanterns at the top, premium and elegant.'}
          className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base focus:border-rani focus:outline-none focus:ring-2 focus:ring-rani/20" />
        <span className="mt-1 block text-xs text-mute">Your words are sent as written. A style below is optional.</span>
      </label>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Style starter (optional)</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {AI_STYLE_LIST.map((s) => (
            <Choice key={s.key} on={style === s.key} onClick={() => setStyle(style === s.key ? null : s.key)}>{s.name}</Choice>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">Main colours (optional)</span>
        <Input value={colors} maxLength={200} onChange={(e) => setColors(e.target.value)} placeholder="maroon, gold and ivory" />
      </label>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Text colour on the card</legend>
        <div className="grid max-w-md grid-cols-3 gap-2">
          {([['auto', 'Automatic'], ['light', 'Dark text'], ['dark', 'Light text']] as const).map(([t, name]) => (
            <Choice key={t} on={tone === t} onClick={() => setTone(t)}>{name}</Choice>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-2 sm:grid-cols-2">
        {mode === 'background' ? (
          <>
            <Check2 checked={keepCentreClear} onChange={setKeepCentreClear} title="Keep the centre clear for names" hint="Turn off to send your description exactly as written." />
            <Check2 checked={panel} onChange={setPanel} title="Soft panel behind the text" hint="Helps the words stay readable on busy pictures." />
          </>
        ) : (
          <p className="text-sm text-mute sm:col-span-2">The AI draws the whole card and we leave an empty space for each guest's name. AI can misspell words, so check every name and date on the pictures before choosing one.</p>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">How many pictures</legend>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((n) => <Choice key={n} on={count === n} onClick={() => setCount(n)}>{n}</Choice>)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Quality</legend>
          <div className="grid grid-cols-3 gap-2">
            {([['low', 'Draft'], ['medium', 'Good'], ['high', 'Best']] as const).map(([q, name]) => <Choice key={q} on={quality === q} onClick={() => setQuality(q)}>{name}</Choice>)}
          </div>
        </fieldset>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="primary" onClick={generate} disabled={busy || !canMake}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          {images.length ? 'Make new pictures' : count === 1 ? 'Make a picture' : `Make ${count} pictures`}
        </Button>
        <span className="text-sm text-mute" aria-live="polite">{busy ? 'Drawing your card. This takes about a minute.' : canMake ? 'Uses your OpenAI credit, a few cents per picture.' : 'Describe the card or choose a style to begin.'}</span>
      </div>
      {err ? <p role="alert" className="rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">{err}</p> : null}
      {images.length > 0 ? (
        <div>
          <p className="mb-2 text-sm font-semibold">Choose one</p>
          <div className={`grid gap-3 ${images.length === 1 ? 'max-w-[14rem] grid-cols-1' : images.length === 2 ? 'max-w-md grid-cols-2' : 'max-w-xl grid-cols-2 sm:grid-cols-4'}`}>
            {images.map((im, i) => {
              const on = picked?.id === im.id;
              return (
                <button key={im.id} type="button" aria-pressed={on} onClick={() => onPick({ id: im.id, url: im.url, tone, panel: mode === 'background' && panel, mode })}
                  className={`relative overflow-hidden rounded-xl border-2 text-left transition ${on ? 'border-rani shadow-[var(--shadow-lift)]' : 'border-transparent hover:border-line'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={im.url} alt={`AI picture ${i + 1}`} className="aspect-[2/3] w-full object-cover" />
                  {on ? <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-rani text-white"><Check className="size-4" /></span> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** A plain colour card with couple, date, time and venue already filled in. Only the guest name and count change per card. */
export function PlainCardPanel({ color, onColor }: { color: string | null; onColor: (c: string) => void }) {
  const cur = color ?? SWATCHES[0];
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,14rem)_1fr]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={cur} src={`/api/demo/plain?color=${encodeURIComponent(cur)}`} alt="Preview of the plain card with sample names" className="aspect-[2/3] w-full rounded-xl border border-line object-cover" />
      <div className="space-y-4">
        <p className="text-sm text-mute">A clean card with the couple's names, date, time and venue already filled in from your details. Each guest's name and "With Family" or guest count is added automatically.</p>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Background colour</legend>
          <div className="flex flex-wrap gap-2">
            {SWATCHES.map((c) => (
              <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => onColor(c)}
                style={{ background: c }} className={`size-11 rounded-full border-2 ${color === c ? 'border-rani ring-2 ring-rani/30' : 'border-line'}`} />
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-3 text-sm font-semibold">
          Any colour
          <input type="color" value={cur} onChange={(e) => onColor(e.target.value)} className="h-11 w-16 cursor-pointer rounded-lg border border-line bg-white p-1" />
        </label>
      </div>
    </div>
  );
}
