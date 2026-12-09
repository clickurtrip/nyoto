'use client';
import { useActionState, useState } from 'react';
import { Check, Loader2, Plus, Trash2 } from 'lucide-react';
import { deleteEventAction, updateEventAction, type FormState } from '@/app/app/actions';
import { Button, Card, CardHeader, Field, Input, Textarea } from '@/components/ui';
import { Modal } from '@/components/modal';
import { toast } from '@/components/toast';
import type { Ceremony } from '@/lib/types';
import { inr } from '@/lib/pricing';

export type PackageOption = { id: string; name: string; cap: number; list: number; pay: number; free: boolean; blurb: string };
export type TemplateOption = { key: string; name: string; blurb: string };

type EventDefaults = {
  coupleNames?: string;
  title?: string | null;
  hostLine?: string | null;
  eventDate?: string | null;
  eventTime?: string | null;
  venueName?: string | null;
  venueCity?: string | null;
  mapUrl?: string | null;
  clientName?: string | null;
};

export function CoreFields({ d, partner, errors = {} }: { d: EventDefaults; partner: boolean; errors?: Record<string, string> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {partner ? (
        <Field label="Client name" hint="Only you see this. It helps you find the event later." error={errors.clientName} className="sm:col-span-2">
          <Input name="clientName" defaultValue={d.clientName ?? ''} required maxLength={100} placeholder="e.g. Mehta family" />
        </Field>
      ) : null}
      <Field label="Couple names" hint="Printed on the card exactly as you type it" error={errors.coupleNames} className="sm:col-span-2">
        <Input name="coupleNames" defaultValue={d.coupleNames ?? ''} required maxLength={80} placeholder="Priya & Rahul" />
      </Field>
      <Field label="Host line (optional)" hint="A line of blessings or the host families" className="sm:col-span-2">
        <Input name="hostLine" defaultValue={d.hostLine ?? ''} maxLength={160} placeholder="With blessings of Mr. & Mrs. Mehta and Mr. & Mrs. Sharma" />
      </Field>
      <Field label="Wedding date">
        <Input name="eventDate" type="date" defaultValue={d.eventDate ?? ''} />
      </Field>
      <Field label="Time (optional)" hint="Printed on the card, e.g. 7:00 pm onwards" className="sm:col-span-2">
        <Input name="eventTime" defaultValue={d.eventTime ?? ''} maxLength={60} placeholder="7:00 pm onwards" />
      </Field>
      <Field label="City">
        <Input name="venueCity" defaultValue={d.venueCity ?? ''} maxLength={80} placeholder="Mumbai" />
      </Field>
      <Field label="Venue" className="sm:col-span-2">
        <Input name="venueName" defaultValue={d.venueName ?? ''} maxLength={120} placeholder="The Grand Palace Banquets" />
      </Field>
      <Field label="Google Maps link (optional)" hint="Guests get a one-tap Directions button" error={errors.mapUrl} className="sm:col-span-2">
        <Input name="mapUrl" type="url" defaultValue={d.mapUrl ?? ''} maxLength={500} placeholder="https://maps.google.com/..." />
      </Field>
    </div>
  );
}

function ErrorLine({ state }: { state: FormState }) {
  return state?.error ? (
    <p role="alert" className="rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">
      {state.error}
    </p>
  ) : null;
}

function CeremoniesEditor({ value, onChange }: { value: Ceremony[]; onChange: (v: Ceremony[]) => void }) {
  const set = (i: number, patch: Partial<Ceremony>) => onChange(value.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  return (
    <div className="space-y-3">
      {value.length === 0 ? <p className="text-sm text-mute">No functions yet. Add the mehendi, sangeet, wedding and reception so guests see every date and venue.</p> : null}
      {value.map((c, i) => (
        <div key={c.id} className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-[1.2fr_1fr_1fr_auto]">
          <Input aria-label="Function name" placeholder="Sangeet" value={c.name} maxLength={60} onChange={(e) => set(i, { name: e.target.value })} />
          <Input aria-label="Date" type="date" value={c.date} onChange={(e) => set(i, { date: e.target.value })} />
          <Input aria-label="Time" placeholder="7:00 pm onwards" value={c.time} maxLength={40} onChange={(e) => set(i, { time: e.target.value })} />
          <button type="button" aria-label={`Remove ${c.name || 'function'}`} onClick={() => onChange(value.filter((_, j) => j !== i))} className="grid size-10 place-items-center self-center rounded-lg text-mute hover:bg-[#fde7e9] hover:text-[#a3202a]">
            <Trash2 className="size-4" />
          </button>
          <Input aria-label="Venue" className="sm:col-span-2" placeholder="Venue (leave empty if same as wedding)" value={c.venue} maxLength={160} onChange={(e) => set(i, { venue: e.target.value })} />
          <Input aria-label="Map link" className="sm:col-span-2" type="url" placeholder="Map link (optional)" value={c.mapUrl ?? ''} maxLength={500} onChange={(e) => set(i, { mapUrl: e.target.value })} />
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...value, { id: Math.random().toString(36).slice(2, 10), name: '', date: '', time: '', venue: '' }])}>
        <Plus className="size-4" /> Add a function
      </Button>
    </div>
  );
}

export function EventSettingsForm({
  eventId,
  partner,
  defaults,
  ceremonies,
  messageTemplate,
  rsvpDeadline,
}: {
  eventId: string;
  partner: boolean;
  defaults: EventDefaults;
  ceremonies: Ceremony[];
  messageTemplate: string;
  rsvpDeadline: string | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(async (p, fd) => {
    const r = await updateEventAction(eventId, p, fd);
    if (r?.ok) toast('Saved');
    return r;
  }, undefined);
  const [cer, setCer] = useState<Ceremony[]>(ceremonies);
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="ceremonies" value={JSON.stringify(cer)} />
      <Card>
        <CardHeader title="Wedding details" hint="Changing the couple, date or venue updates the card. You will need to make the images again." />
        <div className="p-5"><CoreFields d={defaults} partner={partner} /></div>
      </Card>
      <Card>
        <CardHeader title="Functions" hint="Shown on each guest's invitation page with a map button and Add to calendar." />
        <div className="p-5"><CeremoniesEditor value={cer} onChange={setCer} /></div>
      </Card>
      <Card>
        <CardHeader title="WhatsApp message" hint="The text that goes with each guest's link." />
        <div className="space-y-3 p-5">
          <Textarea name="messageTemplate" defaultValue={messageTemplate} rows={8} maxLength={2000} />
          <p className="text-xs text-mute">
            You can use <code className="rounded bg-[#f4ecf1] px-1">{'{name}'}</code> <code className="rounded bg-[#f4ecf1] px-1">{'{link}'}</code> <code className="rounded bg-[#f4ecf1] px-1">{'{couple}'}</code> <code className="rounded bg-[#f4ecf1] px-1">{'{date}'}</code> <code className="rounded bg-[#f4ecf1] px-1">{'{venue}'}</code> <code className="rounded bg-[#f4ecf1] px-1">{'{pax}'}</code> <code className="rounded bg-[#f4ecf1] px-1">{'{host}'}</code> <code className="rounded bg-[#f4ecf1] px-1">{'{rsvp}'}</code> (a button-style WhatsApp reply link). The message must include {'{link}'}.
          </p>
          <Field label="Ask guests to reply by (optional)">
            <Input name="rsvpDeadline" type="date" defaultValue={rsvpDeadline ?? ''} className="max-w-56" />
          </Field>
        </div>
      </Card>
      <ErrorLine state={state} />
      <div className="flex justify-end">
        <Button type="submit" variant="accent" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null} Save changes
        </Button>
      </div>
    </form>
  );
}

export function DeleteEvent({ eventId, coupleNames }: { eventId: string; coupleNames: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        <Trash2 className="size-4" /> Delete this event
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Delete this event?">
        <p className="text-sm text-mute">
          This permanently deletes the event, all guests, their RSVPs and generated images. Guest links will stop working. This cannot be undone.
        </p>
        <Field label={`Type “${coupleNames}” to confirm`} className="mt-4">
          <Input value={text} onChange={(e) => setText(e.target.value)} autoFocus />
        </Field>
        {err ? <p role="alert" className="mt-3 text-sm font-medium text-[#a3202a]">{err}</p> : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>Keep event</Button>
          <Button
            variant="danger"
            disabled={busy || text.trim() !== coupleNames.trim()}
            onClick={async () => {
              setBusy(true);
              const r = await deleteEventAction(eventId, text);
              if (r?.error) {
                setErr(r.error);
                setBusy(false);
              }
            }}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : null} Delete event
          </Button>
        </div>
      </Modal>
    </>
  );
}
