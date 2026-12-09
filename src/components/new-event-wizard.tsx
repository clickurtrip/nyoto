'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, Droplet, ImageUp, Loader2, Palette, Rocket, Sparkles } from 'lucide-react';
import { activateEventAction, saveDraftAction, setPlanAction } from '@/app/app/actions';
import { api } from '@/components/api-client';
import { toast } from '@/components/toast';
import { Button, Card, StatusBadge } from '@/components/ui';
import { AiCardPanel, PlainCardPanel, UploadCardPanel, type AiPick, type UploadPick } from '@/components/ai-card-panel';
import { CoreFields } from '@/components/event-forms';
import { MAX_SELF_SERVE_GUESTS, PLUS_EXTRA_PER_100, planForGuests, quote, inr, type BillingMode } from '@/lib/pricing';

export type TemplateOption = { key: string; name: string; blurb: string };
type Billing = { billingMode: BillingMode; discountPct: number; commissionPct: number };

const STEPS = ['The wedding', 'Card design', 'Guests and plan', 'Review'];
const CHIPS = [100, 250, 500, 750, 1000, 1500, 2000, 3000];

export type DraftInfo = {
  id: string;
  guestCap: number;
  guestCount: number;
  defaults: { coupleNames: string; hostLine: string | null; eventDate: string | null; eventTime: string | null; venueName: string | null; venueCity: string | null; mapUrl: string | null; clientName: string | null };
};

export function NewEventWizard({ partner, templates, billing, aiEnabled, aiAccountOff, draft }: { partner: boolean; templates: TemplateOption[]; billing: Billing; aiEnabled: boolean; aiAccountOff?: boolean; draft?: DraftInfo }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [serverError, setServerError] = useState('');
  const [draftId, setDraftId] = useState<string | null>(draft?.id ?? null);
  const [touchedCard, setTouchedCard] = useState(false);
  const [step, setStep] = useState(draft ? 1 : 0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [summaryList, setSummaryList] = useState<string[]>([]);
  const [tpl, setTpl] = useState(templates[0]?.key ?? 'royal');
  const [cardTab, setCardTab] = useState<'templates' | 'plain' | 'upload' | 'ai'>('templates');
  const [ai, setAi] = useState<AiPick | null>(null);
  const [plain, setPlain] = useState<string | null>(null);
  const [up, setUp] = useState<UploadPick | null>(null);
  const [guests, setGuests] = useState(draft?.guestCap ?? 500);
  const [review, setReview] = useState<Record<string, string>>({});
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const minGuests = draft?.guestCount ?? 0;

  const plan = planForGuests(guests);
  const q = quote(plan.packageId, billing, guests);
  const tooMany = guests > MAX_SELF_SERVE_GUESTS;

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus();
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (step === 3 && form.current) {
      const fd = new FormData(form.current);
      setReview(Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)])));
    }
  }, [step]);

  function validateEl(el: HTMLInputElement) {
    const msg = el.checkValidity() ? '' : el.validity.valueMissing ? 'This is needed to continue' : el.validity.typeMismatch ? 'Enter a full link starting with https://' : el.validationMessage;
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    setErrors((e) => { const n = { ...e }; if (msg) n[el.name] = msg; else delete n[el.name]; return n; });
    return !msg;
  }

  function stepValid(): boolean {
    const box = form.current?.querySelector<HTMLElement>(`[data-step="${step}"]`);
    if (!box) return true;
    const bad: HTMLInputElement[] = [];
    box.querySelectorAll<HTMLInputElement>('input[name]').forEach((el) => { if (el.type !== 'hidden' && !validateEl(el)) bad.push(el); });
    if (step === 2 && (guests < Math.max(1, minGuests) || tooMany)) {
      setSummaryList(['guests']);
      return false;
    }
    setSummaryList(bad.map((b) => b.name));
    if (bad.length) { bad[0].focus(); return false; }
    return true;
  }

  function next() {
    if (!stepValid()) return;
    setServerError('');
    start(async () => {
      try {
        if (step === 0) {
          const r = await saveDraftAction(draftId, new FormData(form.current!));
          if (r.error || !r.id) { setServerError(r.error || 'Could not save. Try again.'); return; }
          if (!draftId) toast('Draft saved. You can finish setting it up later.');
          setDraftId(r.id);
        } else if (step === 1 && draftId && touchedCard) {
          if (up) {
            const fd = new FormData();
            fd.append('file', up.file);
            fd.append('mode', up.mode);
            fd.append('panel', up.panel ? '1' : '0');
            const res = await fetch(`/api/events/${draftId}/design/upload`, { method: 'POST', body: fd });
            if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Upload failed');
          } else if (plain) await api(`/api/events/${draftId}/design/plain`, { method: 'POST', json: { color: plain } });
          else if (ai) await api(`/api/events/${draftId}/design/ai`, { method: 'POST', json: { imageId: ai.id, tone: ai.tone, panel: ai.panel, mode: ai.mode } });
          else await api(`/api/events/${draftId}/design/template`, { method: 'POST', json: { key: tpl } });
          setTouchedCard(false);
        } else if (step === 2 && draftId) {
          const r = await setPlanAction(draftId, guests);
          if (r?.error) { setServerError(r.error); return; }
        }
        setStep((s) => Math.min(3, s + 1));
      } catch (e) {
        setServerError((e as Error).message || 'Something went wrong. Try again.');
      }
    });
  }
  function activate() {
    if (!draftId) return;
    setServerError('');
    start(async () => {
      const r = await activateEventAction(draftId);
      if (r?.error) { setServerError(r.error); return; }
      toast('Event is active. Now add your guests.');
      router.push(`/app/events/${draftId}/guests`);
    });
  }
  const back = () => setStep((s) => Math.max(0, s - 1));
  const label: Record<string, string> = { coupleNames: 'Couple names', clientName: 'Client name', mapUrl: 'Google Maps link', guests: 'Number of guests' };

  const chosenCard = up ? 'Your uploaded card' : plain ? 'Plain colour card' : ai ? 'Your AI card' : templates.find((t) => t.key === tpl)?.name ?? '';

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => { e.preventDefault(); if (step < 3) next(); else activate(); }}
      onKeyDown={(e) => { if (e.key === 'Enter' && step < 3 && step !== 1 && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); next(); } }}
      onBlurCapture={(e) => { const el = e.target as unknown as HTMLInputElement; if (el.tagName === 'INPUT' && el.name && el.type !== 'hidden' && (el.value || errors[el.name])) validateEl(el); }}
      className="pb-24 md:pb-0"
    >
      <input type="hidden" name="templateKey" value={tpl} />

      <ol className="mb-6 flex items-center gap-2" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2" aria-current={i === step ? 'step' : undefined}>
            <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${i < step ? 'bg-mehendi text-white' : i === step ? 'bg-rani text-white' : 'bg-[#f1e7ee] text-mute'}`}>
              {i < step ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={`hidden text-sm font-semibold lg:block ${i === step ? 'text-ink' : 'text-mute'}`}>{s}</span>
            {i < STEPS.length - 1 ? <span className={`h-0.5 flex-1 rounded ${i < step ? 'bg-mehendi' : 'bg-[#eadde6]'}`} aria-hidden="true" /> : null}
          </li>
        ))}
      </ol>
      <div className="mb-1 flex items-center gap-2">
        <p className="text-sm font-semibold text-rani-deep lg:hidden">Step {step + 1} of 4</p>
        {draftId ? <StatusBadge status="draft" /> : null}
      </div>
      <h2 ref={heading} tabIndex={-1} className="mb-1 font-display text-2xl text-night outline-none">{STEPS[step]}</h2>
      <p className="mb-5 text-mute">{['Tell us who is getting married and where. You can change all of this later.', 'Pick a ready-made design, or let AI draw one for you.', 'How many people will you invite? We pick the plan that fits.', 'Check everything, then activate your event to unlock sending.'][step]}</p>

      {summaryList.length > 0 ? (
        <div role="alert" className="mb-5 rounded-xl border border-[#efc4c8] bg-[#fdecee] p-4">
          <p className="font-semibold text-[#a3202a]">Please fix {summaryList.length === 1 ? 'this' : 'these'} to continue</p>
          <ul className="mt-1 list-disc pl-5 text-sm text-[#a3202a]">
            {summaryList.map((n) => (
              <li key={n}><button type="button" className="underline" onClick={() => form.current?.querySelector<HTMLInputElement>(`[name="${n}"]`)?.focus()}>{label[n] ?? n}{errors[n] ? `: ${errors[n]}` : ''}</button></li>
            ))}
          </ul>
        </div>
      ) : null}

      <Card className="p-5" data-step="0" hidden={step !== 0}>
        <CoreFields d={draft?.defaults ?? {}} partner={partner} errors={errors} />
      </Card>

      <div hidden={step !== 1}>
        <div role="tablist" aria-label="Card source" className="mb-4 inline-flex rounded-xl bg-[#f1e7ee] p-1">
          {([['templates', 'Ready-made', Palette], ['plain', 'Plain colour', Droplet], ['upload', 'Upload yours', ImageUp], ['ai', 'Create with AI', Sparkles]] as const).map(([k, name, Icon]) => (
            <button key={k} type="button" role="tab" aria-selected={cardTab === k} onClick={() => setCardTab(k)}
              className={`flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${cardTab === k ? 'bg-white text-ink shadow-sm' : 'text-mute hover:text-ink'}`}>
              <Icon className="size-4" /> {name}
            </button>
          ))}
        </div>
        {cardTab === 'templates' ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {templates.map((t) => {
              const on = !ai && !plain && !up && tpl === t.key;
              return (
                <button type="button" key={t.key} onClick={() => { setTpl(t.key); setAi(null); setPlain(null); setUp(null); setTouchedCard(true); }} aria-pressed={on}
                  className={`relative overflow-hidden rounded-xl border-2 bg-white text-left transition ${on ? 'border-rani shadow-[var(--shadow-lift)]' : 'border-transparent hover:border-line'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/templates/${t.key}/preview`} alt={`${t.name} design`} className="aspect-[3/4] w-full object-cover" loading="lazy" />
                  {on ? <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-rani text-white"><Check className="size-4" /></span> : null}
                  <span className="block px-2.5 py-2 text-sm font-semibold">{t.name}</span>
                </button>
              );
            })}
          </div>
        ) : cardTab === 'plain' ? (
          <Card className="p-5"><PlainCardPanel color={plain} onColor={(c) => { setPlain(c); setAi(null); setUp(null); setTouchedCard(true); }} /></Card>
        ) : cardTab === 'upload' ? (
          <Card className="p-5"><UploadCardPanel value={up} onChange={(v) => { setUp(v); if (v) { setAi(null); setPlain(null); setTouchedCard(true); } }} /></Card>
        ) : (
          <Card className="p-5"><AiCardPanel enabled={aiEnabled} accountOff={aiAccountOff} picked={ai} onPick={(p) => { setAi(p); if (p) { setPlain(null); setUp(null); setTouchedCard(true); } }} /></Card>
        )}
        <p className="mt-4 text-sm text-mute">You can move, resize and restyle every line later, or upload your own card.</p>
      </div>

      <Card className="p-5" data-step="2" hidden={step !== 2}>
        <label className="block max-w-xs">
          <span className="mb-1.5 block text-sm font-semibold">How many guests will you invite?</span>
          <input name="guests" type="number" inputMode="numeric" min={Math.max(1, minGuests)} max={MAX_SELF_SERVE_GUESTS} required value={guests || ''}
            onChange={(e) => setGuests(Math.round(Number(e.target.value)) || 0)}
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-lg focus:border-rani focus:outline-none focus:ring-2 focus:ring-rani/20" />
          <span className="mt-1 block text-xs text-mute">Count each household once. You can raise this later.</span>
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          {CHIPS.map((c) => (
            <button key={c} type="button" onClick={() => setGuests(c)} aria-pressed={guests === c}
              className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition-colors ${guests === c ? 'border-rani bg-rani-soft text-rani-deep' : 'border-line bg-white hover:bg-[#faf3f7]'}`}>
              {c.toLocaleString('en-IN')}
            </button>
          ))}
        </div>
        <div className="mt-6 rounded-2xl border border-line bg-[#fcf6fa] p-5" aria-live="polite">
          {tooMany ? (
            <>
              <p className="font-semibold">That is a very big event</p>
              <p className="mt-1 text-sm text-mute">For more than {MAX_SELF_SERVE_GUESTS.toLocaleString('en-IN')} guests we set up a custom plan. Create the event with {MAX_SELF_SERVE_GUESTS.toLocaleString('en-IN')} guests for now, or contact us.</p>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-sm text-mute">Your plan</p>
                  <p className="font-display text-2xl text-night">{plan.name}</p>
                  <p className="text-sm text-mute">Up to {plan.cap.toLocaleString('en-IN')} guests</p>
                </div>
                <div className="text-right">
                  <p className="font-display text-3xl text-night">{q.free ? 'Free' : inr(q.amount)}</p>
                  <p className="text-xs text-mute">{q.free ? <><s>{inr(q.listPrice)}</s> in early access</> : q.discount ? <><s>{inr(q.listPrice)}</s> partner rate, + GST</> : '+ GST'}</p>
                </div>
              </div>
              {plan.packageId === 'plus' ? <p className="mt-3 text-sm text-mute">Grand plan plus {inr(PLUS_EXTRA_PER_100)} for every extra 100 guests above 1,000.</p> : null}
            </>
          )}
        </div>
      </Card>

      <Card className="p-5" hidden={step !== 3}>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {[['Couple', review.coupleNames], ...(partner ? [['Client', review.clientName]] : []), ['Date', review.eventDate || 'Not set'], ['Venue', [review.venueName, review.venueCity].filter(Boolean).join(', ') || 'Not set'], ['Card', chosenCard], ['Guests', `${guests.toLocaleString('en-IN')} (${plan.name} plan)`], ['Price', q.free ? 'Free in early access' : inr(q.amount) + ' + GST']].map(([k, v]) => (
            <div key={k}><dt className="text-mute">{k}</dt><dd className="font-semibold">{v}</dd></div>
          ))}
        </dl>
        {ai ? (
          <div className="mt-5 flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ai.url} alt="Your AI card" className="h-28 w-[4.5rem] rounded-lg object-cover ring-1 ring-line" />
            <p className="text-sm text-mute">Your AI card will be set up with the names and details above.</p>
          </div>
        ) : null}
        <div className="mt-5 rounded-xl bg-[#fcf6fa] p-4 text-sm text-mute">
          <p className="font-semibold text-ink">What activating does</p>
          <p className="mt-1">It confirms the plan above and unlocks sending. Nothing is sent to anyone until you start sending yourself, and you can still change the card, guests and details afterwards.</p>
        </div>
      </Card>

      {serverError ? <p role="alert" className="mt-4 rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">{serverError}</p> : null}

      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-line bg-white/95 px-4 py-3 backdrop-blur md:static md:mt-6 md:border-0 md:bg-transparent md:p-0">
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={back} disabled={step === 0 || pending} className={step === 0 ? 'invisible' : ''}>
            <ArrowLeft className="size-4" /> Back
          </Button>
          {draftId ? <Link href="/app" className="hidden px-3 text-sm font-semibold text-mute underline hover:text-ink sm:block">Save and finish later</Link> : null}
        </div>
        {step < 3 ? (
          <Button type="submit" variant="accent" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null} {step === 0 ? 'Save draft and continue' : 'Continue'} {!pending ? <ArrowRight className="size-4" /> : null}
          </Button>
        ) : (
          <Button type="submit" variant="accent" size="lg" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />} Activate event
          </Button>
        )}
      </div>
    </form>
  );
}
