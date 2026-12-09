'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Download, FileText, Loader2, MessageCircle, Trash2, TriangleAlert } from 'lucide-react';
import { api } from '@/components/api-client';
import { Badge, Button, Card, CardHeader } from '@/components/ui';
import { Modal } from '@/components/modal';
import { toast } from '@/components/toast';
import { formatPhone } from '@/lib/phone';
import { whatsappUrl } from '@/lib/format';
import { TEMPLATE_BODY, TEMPLATE_BUTTONS, TEMPLATE_SAMPLES } from '@/lib/wa-template';

type Kind = 'id' | 'ticket' | 'photo';
type FileRow = { id: string; kind: Kind; mime: string; source: 'web' | 'whatsapp'; at: number };
type TravelRow = { mode: string | null; fromCity: string | null; arrivalAt: string | null; number: string | null; note: string | null } | null;
export type DetailRow = { id: string; name: string; phone: string | null; token: string; rsvp: 'pending' | 'yes' | 'no' | 'maybe'; via: 'web' | 'whatsapp' | null; files: FileRow[]; travel: TravelRow };
type Wa = { ready: boolean; number: string; hasToken: boolean; hasPhoneId: boolean; hasVerify: boolean; hasSecret: boolean; hasWaba: boolean; template: string; lang: string; webhook: string };

type Conn = { ok: boolean; error?: string; number?: string; name?: string; nameStatus?: string; quality?: string; tier?: string; template?: { status: string; category?: string; reason?: string } | null; templateNote?: string; templateName?: string };
const LABEL: Record<Kind, string> = { photo: 'Photo', id: 'ID card', ticket: 'Ticket' };
const ARRIVAL = (t: TravelRow) => (t?.arrivalAt ? new Date(t.arrivalAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

export function GuestDetails({ eventId, baseUrl, couple, active, collectAllowed = true, collect, wa, hasRsvpLine, rows }: {
  eventId: string; baseUrl: string; couple: string; active: boolean; collectAllowed?: boolean; collect: { id: boolean; ticket: boolean; photo: boolean }; wa: Wa; hasRsvpLine: boolean; rows: DetailRow[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'coming' | 'missing'>('all');
  const [open, setOpen] = useState<DetailRow | null>(null);
  const [check, setCheck] = useState<Conn | null>(null);
  async function runCheck() {
    setBusy('check');
    try { setCheck(await api<Conn>('/api/whatsapp/check')); } catch (e) { setCheck({ ok: false, error: (e as Error).message }); } finally { setBusy(null); }
  }
  const kinds = (['photo', 'id', 'ticket'] as const).filter((k) => collect[k]);

  async function patch(body: Record<string, boolean>, ok?: string) {
    setBusy(Object.keys(body)[0]);
    try {
      await api(`/api/events/${eventId}/collect`, { method: 'PATCH', json: body });
      if (ok) toast(ok);
      router.refresh();
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(null); }
  }

  const has = (r: DetailRow, k: Kind) => r.files.some((f) => f.kind === k);
  const missing = (r: DetailRow) => kinds.filter((k) => !has(r, k));
  const list = useMemo(() => rows.filter((r) => (filter === 'all' ? true : filter === 'coming' ? r.rsvp === 'yes' || r.rsvp === 'maybe' : r.rsvp !== 'no' && missing(r).length > 0)), [rows, filter, kinds.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const stat = (k: Kind) => ({ n: rows.filter((r) => has(r, k)).length, total: rows.filter((r) => r.rsvp !== 'no').length });
  const remind = (r: DetailRow) => {
    const need = missing(r).map((k) => ({ photo: 'photo', id: 'ID card', ticket: 'travel ticket' }[k])).join(', ');
    return whatsappUrl(r.phone!, `Dear ${r.name},\n\nTo help with the arrangements for ${couple}'s wedding, please share your ${need} here:\n${baseUrl}/i/${r.token}\n\nThank you!`);
  };

  const toggle = (k: Kind, field: string, title: string, hint: string) => (
    <label key={k} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-white p-4">
      <input type="checkbox" className="mt-1 size-5 accent-[#b0245f]" checked={collect[k]} disabled={busy === field || !collectAllowed} onChange={(e) => patch({ [field]: e.target.checked })} />
      <span><span className="block font-semibold">{title}</span><span className="block text-sm text-mute">{hint}</span></span>
    </label>
  );

  return (
    <div className="space-y-6">
      {/* WhatsApp */}
      <Card>
        <CardHeader title="WhatsApp replies" hint="Guests tap a link in your invitation, chat with your WhatsApp Business number, and their reply is recorded here." action={<Badge tone={wa.ready ? 'green' : 'amber'}>{wa.ready ? 'Connected' : 'Not set up'}</Badge>} />
        <div className="space-y-4 p-5 text-[15px]">
          {wa.ready ? (
            <>
              <p>Guests reply Yes, Maybe or No with one tap, tell us how many are coming, and can send their ID, ticket or photo in the same chat. Replies appear on the Responses page marked "WhatsApp".</p>
              {hasRsvpLine ? (
                <p className="flex items-center gap-2 font-medium text-mehendi"><Check className="size-4" /> Your invitation message already has the WhatsApp reply link.</p>
              ) : (
                <Button variant="accent" disabled={busy === 'addRsvpLine'} onClick={() => patch({ addRsvpLine: true }, 'Added to your invitation message')}>
                  {busy === 'addRsvpLine' ? <Loader2 className="size-4 animate-spin" /> : <MessageCircle className="size-4" />} Add the WhatsApp reply link to my message
                </Button>
              )}
              <p className="text-sm text-mute">Sending business number: +{wa.number}. Webhook address for Meta: <code className="rounded bg-[#f4ecf1] px-1">{wa.webhook}</code></p>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="outline" onClick={runCheck} disabled={busy === 'check'}>{busy === 'check' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Check connection</Button>
              </div>
              {check && (check.ok ? (
                <dl className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-xl border border-line p-4 text-sm sm:grid-cols-3">
                  {([['Number', check.number], ['Business name', `${check.name} (${(check.nameStatus || '').toLowerCase()})`], ['Quality', check.quality], ['Daily limit', (check.tier || '').replace('TIER_', '').replace('_', ' ').toLowerCase()],
                    ['Template', check.template ? `${check.template.status}${check.template.category ? ' · ' + check.template.category.toLowerCase() : ''}` : check.templateNote]] as const).map(([l, v]) => (
                    <div key={l}><dt className="text-xs text-mute">{l}</dt><dd className="font-medium">{v || '-'}</dd></div>
                  ))}
                  {check.template?.reason && check.template.reason !== 'NONE' && <div className="col-span-full text-[#a3202a]">Rejected: {check.template.reason}</div>}
                </dl>
              ) : <p role="alert" className="rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">{check.error}</p>)}
              <details className="rounded-xl border border-line px-4 py-3 text-sm">
                <summary className="cursor-pointer font-semibold">The invitation template to create in Meta (needed for automatic sending)</summary>
                <div className="mt-3 space-y-3">
                  <p>In WhatsApp Manager, go to <b>Message templates, Create template</b>, and enter exactly this:</p>
                  <ul className="list-disc space-y-1 pl-5 text-mute">
                    <li>Category: <b>Marketing</b>. Name: <code>{wa.template}</code>. Language: <code>{wa.lang}</code>.</li>
                    <li>Header: <b>Image</b>. Upload any sample invitation card as the sample.</li>
                    <li>Body (keep the {'{{1}}'} to {'{{5}}'} markers):</li>
                  </ul>
                  <pre className="whitespace-pre-wrap rounded-lg bg-[#fcf6fa] p-3 text-[13px]">{TEMPLATE_BODY}</pre>
                  <p className="text-mute">Sample values for the body, in order: {TEMPLATE_SAMPLES.map((x, i) => `{{${i + 1}}} = ${x}`).join(' · ')}</p>
                  <ul className="list-disc space-y-1 pl-5 text-mute">
                    {TEMPLATE_BUTTONS.map((b) => <li key={b.text}>Button, {b.type}: <b>{b.text}</b>{b.url ? <> · URL <code>{b.url.replace('{APP_URL}', baseUrl)}</code> · sample for the variable: <code>{b.sample}</code></> : null}</li>)}
                  </ul>
                  <p className="text-mute">Keep the buttons in this order. Meta usually approves in a few minutes to a day.</p>
                </div>
              </details>
            </>
          ) : (
            <>
              <p>Guests can already reply on their invitation page. To let them also reply inside WhatsApp, connect the WhatsApp Business Cloud API (a one-time setup by whoever runs this server):</p>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-mute">
                <li>In <b>developers.facebook.com</b>, create an app with the WhatsApp product and add your business number.</li>
                <li>Put these in <code>.env.local</code> and restart: <code>WHATSAPP_TOKEN</code>, <code>WHATSAPP_PHONE_ID</code>, <code>WHATSAPP_NUMBER</code> (digits, with country code), <code>WHATSAPP_VERIFY_TOKEN</code> (any secret word) and <code>WHATSAPP_APP_SECRET</code>.</li>
                <li>In Meta, set the webhook to <code className="break-all">{wa.webhook}</code> with your verify token, and subscribe to <b>messages</b>.</li>
              </ol>
              <p className="text-sm text-mute">Found so far: token {wa.hasToken ? 'yes' : 'no'}, phone id {wa.hasPhoneId ? 'yes' : 'no'}, number {wa.number ? 'yes' : 'no'}, verify word {wa.hasVerify ? 'yes' : 'no'}, app secret {wa.hasSecret ? 'yes' : 'no'}.</p>
            </>
          )}
        </div>
      </Card>

      {/* What to collect */}
      <Card>
        <CardHeader title="Collect from guests" hint="Guests add these on their invitation page, and over WhatsApp if it is connected. Everything is private to you." />
        <div className="grid gap-3 p-5 md:grid-cols-3">
          {!collectAllowed && <p className="rounded-lg bg-[#fff6e5] px-3 py-2 text-sm text-[#8a5a00] sm:col-span-3">Collecting guest documents is not switched on for your account. Ask the person who gave you this login to enable it.</p>}
          {toggle('photo', 'collectPhoto', 'Guest photo', 'One clear photo of each guest.')}
          {toggle('id', 'collectId', 'ID card', 'Aadhaar, passport or licence, up to 4 files each. Guests must agree first.')}
          {toggle('ticket', 'collectTicket', 'Travel ticket', 'Ticket file plus how and when they arrive, for pick-ups.')}
        </div>
        {!active && <p className="mx-5 mb-5 flex items-center gap-2 rounded-lg bg-[#fff6dc] px-3 py-2 text-sm"><TriangleAlert className="size-4" /> Guests can upload only after the event is activated.</p>}
      </Card>

      {kinds.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {kinds.map((k) => (
              <Card key={k} className="p-4">
                <div className="text-sm text-mute">{LABEL[k]}s received</div>
                <div className="mt-1 font-display text-3xl text-night">{stat(k).n}<span className="text-lg text-mute"> / {stat(k).total}</span></div>
                <a href={`/api/events/${eventId}/files.zip?kind=${k}`} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-rani-deep hover:underline"><Download className="size-4" /> Download all</a>
              </Card>
            ))}
            {collect.ticket && (
              <Card className="p-4">
                <div className="text-sm text-mute">Arrivals</div>
                <div className="mt-1 font-display text-3xl text-night">{rows.filter((r) => r.travel?.arrivalAt).length}</div>
                <a href={`/api/events/${eventId}/travel.csv`} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-rani-deep hover:underline"><Download className="size-4" /> Arrival list (Excel)</a>
              </Card>
            )}
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter guests">
            {([['all', 'Everyone'], ['coming', 'Coming or maybe'], ['missing', 'Still missing something']] as const).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-semibold ${filter === k ? 'border-night bg-night text-white' : 'border-line bg-white hover:bg-[#f6eef3]'}`}>{label}</button>
            ))}
            <a href={`/api/events/${eventId}/files.zip`} className="ml-auto inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold hover:bg-[#f6eef3]"><Download className="size-4" /> Everything (ZIP)</a>
          </div>

          <Card>
            <div className="scrollbar-thin overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-[15px]">
                <thead><tr className="border-b border-line text-sm text-mute">
                  <th className="px-4 py-2.5 font-medium">Guest</th><th className="py-2.5 pr-3 font-medium">Reply</th>
                  {kinds.map((k) => <th key={k} className="py-2.5 pr-3 font-medium">{LABEL[k]}</th>)}
                  <th className="w-32 py-2.5 pr-4" />
                </tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-2.5"><div className="font-medium">{r.name}</div><div className="text-xs text-mute">{formatPhone(r.phone)}</div></td>
                      <td className="py-2.5 pr-3"><Badge tone={r.rsvp === 'yes' ? 'green' : r.rsvp === 'no' ? 'gray' : r.rsvp === 'maybe' ? 'amber' : 'pink'}>{{ yes: 'Coming', no: "Can't come", maybe: 'Maybe', pending: 'No reply' }[r.rsvp]}</Badge>{r.via === 'whatsapp' && <span className="ml-1 text-xs text-mute">WhatsApp</span>}</td>
                      {kinds.map((k) => {
                        const n = r.files.filter((f) => f.kind === k).length;
                        return <td key={k} className="py-2.5 pr-3">{n ? <span className="inline-flex items-center gap-1 font-medium text-mehendi"><Check className="size-4" />{n > 1 ? n : ''}{k === 'ticket' && r.travel?.arrivalAt ? <span className="ml-1 text-xs font-normal text-mute">{ARRIVAL(r.travel)}</span> : null}</span> : <span className="text-mute">–</span>}</td>;
                      })}
                      <td className="py-2.5 pr-4 text-right">
                        <div className="flex justify-end gap-1">
                          {r.phone && r.rsvp !== 'no' && missing(r).length > 0 && active && <a href={remind(r)} target="_blank" rel="noopener noreferrer" title="Remind on WhatsApp" aria-label={`Remind ${r.name} on WhatsApp`} className="grid size-9 place-items-center rounded-lg text-mute hover:bg-[#e7f6ee] hover:text-mehendi"><MessageCircle className="size-4" /></a>}
                          <Button size="sm" variant="outline" onClick={() => setOpen(r)} disabled={!r.files.length && !r.travel}>View</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {list.length === 0 && <tr><td colSpan={kinds.length + 3} className="px-4 py-8 text-center text-mute">Nobody here.</td></tr>}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <ViewModal eventId={eventId} row={open} onClose={() => setOpen(null)} onChanged={() => { setOpen(null); router.refresh(); }} />
    </div>
  );
}

function ViewModal({ eventId, row, onClose, onChanged }: { eventId: string; row: DetailRow | null; onClose: () => void; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  if (!row) return null;
  async function del(f: FileRow) {
    if (!confirm('Delete this file for good? The guest can upload it again.')) return;
    setBusy(f.id);
    try { await api(`/api/events/${eventId}/files/${f.id}`, { method: 'DELETE' }); toast('Deleted'); onChanged(); } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(null); }
  }
  const t = row.travel;
  return (
    <Modal open onClose={onClose} title={row.name} wide>
      <div className="space-y-6">
        {(['photo', 'id', 'ticket'] as const).map((k) => {
          const fs = row.files.filter((f) => f.kind === k);
          if (!fs.length) return null;
          return (
            <div key={k}>
              <h3 className="mb-2 text-sm font-semibold">{LABEL[k]}</h3>
              <div className="flex flex-wrap gap-4">
                {fs.map((f) => (
                  <figure key={f.id} className="w-44">
                    {f.mime === 'application/pdf' ? (
                      <a href={`/api/events/${eventId}/files/${f.id}`} target="_blank" rel="noopener noreferrer" className="grid h-56 place-items-center rounded-xl border border-line bg-[#fcf6fa] text-sm font-semibold"><span className="flex flex-col items-center gap-1"><FileText className="size-8 text-rani" /> Open PDF</span></a>
                    ) : (
                      <a href={`/api/events/${eventId}/files/${f.id}`} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/events/${eventId}/files/${f.id}`} alt={`${LABEL[k]} of ${row.name}`} className="h-56 w-full rounded-xl border border-line object-cover" loading="lazy" />
                      </a>
                    )}
                    <figcaption className="mt-1.5 flex items-center justify-between text-xs text-mute">
                      <span>{f.source === 'whatsapp' ? 'via WhatsApp' : 'via invitation page'}</span>
                      <span className="flex gap-1">
                        <a href={`/api/events/${eventId}/files/${f.id}?dl=1`} aria-label="Download" className="grid size-8 place-items-center rounded-lg hover:bg-[#f1e7ee]"><Download className="size-4" /></a>
                        <button onClick={() => del(f)} disabled={busy === f.id} aria-label="Delete" className="grid size-8 place-items-center rounded-lg hover:bg-[#fde7e9] hover:text-[#a3202a]">{busy === f.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}</button>
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          );
        })}
        {t && (t.mode || t.fromCity || t.arrivalAt || t.number || t.note) && (
          <div>
            <h3 className="mb-2 text-sm font-semibold">Travel</h3>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[15px] sm:grid-cols-3">
              {([['How', t.mode], ['From', t.fromCity], ['Arrives', ARRIVAL(t)], ['Number', t.number], ['Note', t.note]] as const).filter(([, v]) => v).map(([l, v]) => (
                <div key={l}><dt className="text-xs text-mute">{l}</dt><dd className="font-medium">{v}</dd></div>
              ))}
            </dl>
          </div>
        )}
        <p className="text-xs text-mute">These files are private to your account and are never shown on a public link.</p>
      </div>
    </Modal>
  );
}
