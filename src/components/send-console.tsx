'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Copy, ExternalLink, Loader2, MessageCircle, Phone, Play, RotateCcw, SkipForward, TriangleAlert } from 'lucide-react';
import { api } from '@/components/api-client';
import { Badge, Button, Card, EmptyState, ProgressBar } from '@/components/ui';
import { Modal } from '@/components/modal';
import { toast } from '@/components/toast';
import { fillMessage, rsvpChatUrl, timeAgo, whatsappUrl } from '@/lib/format';
import { formatPhone } from '@/lib/phone';

export type SendGuest = { id: string; name: string; phone: string | null; pax: number; family: boolean; token: string; sent: boolean; sentAt: number | null; opened: boolean; read: boolean; rsvp: 'pending' | 'yes' | 'no' | 'maybe'; asked: boolean };
type Filter = 'todo' | 'quiet' | 'noreply' | 'replied' | 'nophone' | 'all';

export function SendConsole({ eventId, baseUrl, waNumber, template, vars, guests, stale }: { eventId: string; baseUrl: string; waNumber: string | null; template: string; vars: { couple: string; date: string; venue: string; host: string }; guests: SendGuest[]; stale: number }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('todo');
  const [waiting, setWaiting] = useState<string | null>(null); // guest whose WhatsApp we just opened
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState(false);

  const msgFor = (g: SendGuest) => fillMessage(template, { name: g.name, link: `${baseUrl}/i/${g.token}`, rsvp: waNumber ? rsvpChatUrl(waNumber, g.token) : `${baseUrl}/i/${g.token}`, pax: g.family ? 'family' : String(g.pax), ...vars });
  const counts = useMemo(() => ({
    total: guests.length,
    sent: guests.filter((g) => g.sent).length,
    todo: guests.filter((g) => !g.sent && g.phone).length,
    quiet: guests.filter((g) => g.sent && !g.opened).length,
    noreply: guests.filter((g) => g.sent && g.opened && g.asked && g.rsvp === 'pending').length,
    replied: guests.filter((g) => g.rsvp !== 'pending').length,
    nophone: guests.filter((g) => !g.phone).length,
  }), [guests]);
  const list = useMemo(() => guests.filter((g) => {
    switch (filter) {
      case 'todo': return !g.sent && !!g.phone;
      case 'quiet': return g.sent && !g.opened;
      case 'noreply': return g.sent && g.opened && g.asked && g.rsvp === 'pending';
      case 'replied': return g.rsvp !== 'pending';
      case 'nophone': return !g.phone;
      default: return true;
    }
  }), [guests, filter]);

  async function mark(ids: string[], status: 'sent' | 'pending') {
    setBusy(true);
    try {
      await api(`/api/events/${eventId}/send`, { method: 'POST', json: { ids, status } });
      setSel(new Set());
      router.refresh();
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setBusy(false);
    }
  }
  function openWa(g: SendGuest) {
    if (!g.phone) return;
    window.open(whatsappUrl(g.phone, msgFor(g)), '_blank', 'noopener');
    setWaiting(g.id);
  }

  const FILTERS: [Filter, string, number][] = [
    ['todo', 'To send', counts.todo],
    ['quiet', 'Sent, not opened', counts.quiet],
    ['noreply', 'Opened, no reply', counts.noreply],
    ['replied', 'Replied', counts.replied],
    ['nophone', 'No number', counts.nophone],
    ['all', 'Everyone', counts.total],
  ];

  if (guests.length === 0) {
    return (
      <Card>
        <EmptyState title="No guests yet" body="Add your guest list first, then come back here to send each invitation." action={<Link href={`/app/events/${eventId}/guests`} className="inline-flex h-11 items-center rounded-xl bg-rani px-5 font-semibold text-white hover:bg-rani-deep">Add guests</Link>} />
      </Card>
    );
  }
  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-56 flex-1">
            <div className="flex items-baseline gap-2"><span className="tabular font-display text-3xl text-night">{counts.sent}</span><span className="text-mute">of {counts.total} sent</span></div>
            <div className="mt-2 max-w-sm"><ProgressBar value={counts.sent} max={counts.total} tone="green" /></div>
          </div>
          <Button variant="accent" size="lg" disabled={counts.todo === 0} onClick={() => setFocus(true)}>
            <Play className="size-4" /> Send one by one
          </Button>
        </div>
        {stale > 0 ? (
          <p className="mt-4 flex items-start gap-2 rounded-lg bg-marigold-soft px-3 py-2 text-sm text-[#7a4f00]">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <span>{stale} invitation image{stale === 1 ? ' is' : 's are'} not made yet or out of date. Links still work, but <Link className="font-semibold underline" href={`/app/events/${eventId}/design`}>make the invitations first</Link> so every guest sees the final card.</span>
          </p>
        ) : null}
        <p className="mt-3 text-sm text-mute">
          WhatsApp opens with the message ready. Press Send there, come back, and confirm. <Link href={`/app/events/${eventId}/settings`} className="font-semibold text-rani-deep hover:underline">Edit the message</Link>
        </p>
      </Card>

      <div role="tablist" aria-label="Filter guests" className="scrollbar-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {FILTERS.map(([k, label, n]) => (
          <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={`flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${filter === k ? 'border-night bg-night text-white' : 'border-line bg-white text-ink hover:bg-[#f6eef3]'}`}>
            {label} <span className={`tabular rounded-full px-1.5 text-xs ${filter === k ? 'bg-white/20' : 'bg-[#f1e7ee] text-mute'}`}>{n}</span>
          </button>
        ))}
      </div>

      <Card>
        {sel.size > 0 ? (
          <div className="flex items-center justify-between gap-3 border-b border-line bg-rani-soft/50 px-4 py-2.5 text-sm">
            <span className="font-semibold">{sel.size} selected</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => mark([...sel], 'sent')} disabled={busy}><Check className="size-4" /> Mark as sent</Button>
              <Button size="sm" variant="ghost" onClick={() => setSel(new Set())}>Clear</Button>
            </div>
          </div>
        ) : null}
        {list.length === 0 ? (
          <EmptyState title={filter === 'todo' ? 'Everyone with a number has been sent their invitation' : 'Nobody here'} body={filter === 'todo' ? 'Use the other tabs to follow up with guests who have not opened or replied.' : undefined} />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <input type="checkbox" aria-label={`Select ${g.name}`} checked={sel.has(g.id)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(g.id); else n.delete(g.id); setSel(n); }} className="size-4 accent-[#d81b60]" />
                <div className="min-w-0 flex-1 basis-48">
                  <div className="truncate font-semibold">{g.name}</div>
                  <div className="tabular text-sm text-mute">{g.phone ? formatPhone(g.phone) : 'No WhatsApp number'}{g.sent && g.sentAt ? ` · sent ${timeAgo(g.sentAt)}` : ''}</div>
                </div>
                <div className="flex items-center gap-2">
                  {g.rsvp === 'yes' ? <Badge tone="green">Coming</Badge> : g.rsvp === 'no' ? <Badge tone="red">Can't come</Badge> : g.rsvp === 'maybe' ? <Badge tone="amber">Maybe</Badge> : g.opened ? <Badge tone="pink">Opened</Badge> : g.sent ? <Badge tone="blue">Sent</Badge> : <Badge>Not sent</Badge>}
                  {g.read ? <Badge tone="blue">Read on WhatsApp</Badge> : null}
                </div>
                {waiting === g.id ? (
                  <div className="flex w-full items-center justify-end gap-2 rounded-xl bg-marigold-soft px-3 py-2 text-sm sm:w-auto">
                    <span className="font-medium">Did you send it?</span>
                    <Button size="sm" variant="primary" onClick={async () => { await mark([g.id], 'sent'); setWaiting(null); }} disabled={busy}>Yes, sent</Button>
                    <Button size="sm" variant="ghost" onClick={() => setWaiting(null)}>No</Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    {g.phone ? (
                      <Button size="sm" variant={g.sent ? 'outline' : 'accent'} onClick={() => openWa(g)}>
                        <MessageCircle className="size-4" /> {g.sent ? 'Send again' : 'WhatsApp'}
                      </Button>
                    ) : null}
                    {g.phone ? <a href={`tel:+${g.phone}`} aria-label={`Call ${g.name}`} className="grid size-9 place-items-center rounded-lg border border-line hover:bg-[#f6eef3]"><Phone className="size-4" /></a> : null}
                    <CopyBtn text={msgFor(g)} label={`Copy message for ${g.name}`} />
                    {g.sent ? (
                      <button aria-label={`Mark ${g.name} as not sent`} title="Mark as not sent" onClick={() => mark([g.id], 'pending')} className="grid size-9 place-items-center rounded-lg text-mute hover:bg-[#f1e7ee]"><RotateCcw className="size-4" /></button>
                    ) : (
                      <button aria-label={`Mark ${g.name} as sent`} title="Mark as sent (if you sent it another way)" onClick={() => mark([g.id], 'sent')} className="grid size-9 place-items-center rounded-lg text-mute hover:bg-[#f1e7ee]"><Check className="size-4" /></button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <FocusMode open={focus} onClose={() => setFocus(false)} queue={guests.filter((g) => !g.sent && g.phone)} msgFor={msgFor} mark={mark} />
    </div>
  );
}

function CopyBtn({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button aria-label={label} title="Copy message" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { toast('Could not copy', 'err'); } }} className="grid size-9 place-items-center rounded-lg text-mute hover:bg-[#f1e7ee]">
      {done ? <Check className="size-4 text-mehendi" /> : <Copy className="size-4" />}
    </button>
  );
}

function FocusMode({ open, onClose, queue, msgFor, mark }: { open: boolean; onClose: () => void; queue: SendGuest[]; msgFor: (g: SendGuest) => string; mark: (ids: string[], s: 'sent' | 'pending') => Promise<void> }) {
  const [i, setI] = useState(0);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  // Snapshot the queue when the modal opens so the list does not shift while sending.
  const [snap, setSnap] = useState<SendGuest[]>([]);
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) { setWasOpen(true); setSnap(queue); setI(0); setOpened(false); }
  if (!open && wasOpen) setWasOpen(false);
  if (!open) return null;
  const g = snap[i];
  const done = !g;
  const next = () => { setOpened(false); setI((x) => x + 1); };
  return (
    <Modal open onClose={onClose} title={done ? 'All done' : `Guest ${i + 1} of ${snap.length}`}>
      {done ? (
        <div className="py-6 text-center">
          <div className="mx-auto mb-3 grid size-14 place-items-center rounded-full bg-mehendi-soft text-mehendi"><Check className="size-7" /></div>
          <p className="font-semibold">That was the last guest on your list.</p>
          <p className="mt-1 text-sm text-mute">Come back in a few days to see who opened and replied.</p>
          <Button className="mt-5" variant="primary" onClick={onClose}>Close</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <ProgressBar value={i} max={snap.length} tone="green" />
          <div>
            <div className="font-display text-3xl leading-tight text-night">{g.name}</div>
            <div className="tabular mt-1 text-mute">{formatPhone(g.phone)} · {g.family ? 'With Family (All)' : `${g.pax} ${g.pax === 1 ? 'person' : 'people'}`}</div>
          </div>
          <pre className="max-h-44 overflow-auto whitespace-pre-wrap rounded-xl bg-[#faf3f7] p-3 font-[inherit] text-sm text-ink">{msgFor(g)}</pre>
          {!opened ? (
            <Button variant="accent" size="lg" className="w-full" onClick={() => { window.open(whatsappUrl(g.phone!, msgFor(g)), '_blank', 'noopener'); setOpened(true); }}>
              <ExternalLink className="size-4" /> Open WhatsApp with this message
            </Button>
          ) : (
            <div className="space-y-2">
              <p className="text-center text-sm font-medium">Press Send in WhatsApp, then come back here.</p>
              <Button variant="primary" size="lg" className="w-full" disabled={busy} onClick={async () => { setBusy(true); await mark([g.id], 'sent'); setBusy(false); next(); }}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} I sent it. Next guest
              </Button>
              <Button variant="ghost" className="w-full" onClick={() => setOpened(false)}>Open WhatsApp again</Button>
            </div>
          )}
          <button onClick={next} className="mx-auto flex items-center gap-1.5 text-sm font-medium text-mute hover:text-ink"><SkipForward className="size-4" /> Skip this guest for now</button>
        </div>
      )}
    </Modal>
  );
}
