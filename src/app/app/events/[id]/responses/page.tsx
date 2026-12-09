import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Download, MessageCircle, Phone } from 'lucide-react';
import { getEventFor } from '@/lib/access';
import { eventStats, guestsOf } from '@/lib/events';
import { APP_URL } from '@/lib/config';
import { dateMedium, timeAgo, whatsappUrl } from '@/lib/format';
import { formatPhone } from '@/lib/phone';
import { rsvpAsked } from '@/lib/rsvp';
import { Badge, Card, EmptyState, Stat } from '@/components/ui';

export const metadata: Metadata = { title: 'Responses' };

const FILTERS = [
  ['all', 'Everyone'],
  ['yes', 'Coming'],
  ['maybe', 'Maybe'],
  ['no', "Can't come"],
  ['pending', 'No reply'],
] as const;

export default async function ResponsesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ f?: string }> }) {
  const { id } = await params;
  const { f = 'all' } = await searchParams;
  const got = await getEventFor(id);
  if (!got) notFound();
  const e = got.event;
  const st = eventStats(id);
  const all = guestsOf(id);
  const list = all
    .filter((g) => f === 'all' || (f === 'pending' ? g.rsvpStatus === 'pending' && rsvpAsked(e, g) : g.rsvpStatus === f))
    .sort((a, b) => (b.rsvpAt ?? 0) - (a.rsvpAt ?? 0) || a.name.localeCompare(b.name));
  const comingNotes = all.filter((g) => g.rsvpNote).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="People coming" value={st.confirmedPax} sub={`from ${st.yes} guest${st.yes === 1 ? '' : 's'}`} tone="green" />
        <Stat label="Maybe" value={st.maybe} tone="gold" />
        <Stat label="Can't come" value={st.no} />
        <Stat label="No reply yet" value={st.pending} sub={e.rsvpDeadline ? `Reply by ${dateMedium(e.rsvpDeadline)}` : undefined} tone="pink" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Filter responses" className="scrollbar-thin -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {FILTERS.map(([k, label]) => (
            <Link key={k} href={k === 'all' ? `/app/events/${id}/responses` : `/app/events/${id}/responses?f=${k}`} role="tab" aria-selected={f === k} className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-semibold ${f === k ? 'border-night bg-night text-white' : 'border-line bg-white hover:bg-[#f6eef3]'}`}>
              {label}
            </Link>
          ))}
        </div>
        <a href={`/api/events/${id}/export.xlsx`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold hover:bg-[#f6eef3]"><Download className="size-4" /> Download Excel</a>
      </div>

      <Card>
        {list.length === 0 ? (
          <EmptyState title={all.length === 0 ? 'No guests yet' : 'Nobody here'} body={all.length === 0 ? 'Replies show up here as guests respond on their invitation page.' : undefined} />
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-line text-sm text-mute">
                  <th className="px-4 py-2.5 font-medium">Guest</th>
                  <th className="py-2.5 pr-3 font-medium">Reply</th>
                  <th className="py-2.5 pr-3 font-medium">Coming</th>
                  <th className="py-2.5 pr-3 font-medium">Message from guest</th>
                  <th className="py-2.5 pr-3 font-medium">Last activity</th>
                  <th className="w-24 py-2.5 pr-4" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((g) => {
                  const link = `${APP_URL}/i/${g.token}`;
                  const msg = `Dear ${g.name}, a gentle reminder about the wedding of ${e.coupleNames}. We would love to know if you can join us: ${link}`;
                  return (
                    <tr key={g.id} className="align-top">
                      <td className="px-4 py-3">
                        <div className="font-medium">{g.name}</div>
                        <div className="tabular text-sm text-mute">{g.phone ? formatPhone(g.phone) : 'No number'} · invited {g.family ? 'with family' : g.pax}</div>
                      </td>
                      <td className="py-3 pr-3">{g.rsvpStatus === 'yes' ? <Badge tone="green">Coming</Badge> : g.rsvpStatus === 'no' ? <Badge tone="red">Can't come</Badge> : g.rsvpStatus === 'maybe' ? <Badge tone="amber">Maybe</Badge> : g.openCount > 0 ? (rsvpAsked(e, g) ? <Badge tone="pink">Opened, no reply</Badge> : <Badge tone="pink">Opened</Badge>) : g.sendStatus === 'sent' ? <Badge tone="blue">Sent, not opened</Badge> : <Badge>Not sent</Badge>}{g.rsvpStatus !== 'pending' && g.rsvpVia === 'whatsapp' ? <span className="ml-1.5 text-xs text-mute">WhatsApp</span> : null}</td>
                      <td className="tabular py-3 pr-3">{g.rsvpStatus === 'yes' ? g.rsvpPax ?? (g.family ? '?' : g.pax) : '–'}</td>
                      <td className="max-w-64 py-3 pr-3 text-sm text-ink">{g.rsvpNote || <span className="text-mute">–</span>}</td>
                      <td className="py-3 pr-3 text-sm text-mute">{g.rsvpAt ? `Replied ${timeAgo(g.rsvpAt)}` : g.lastOpenedAt ? `Opened ${timeAgo(g.lastOpenedAt)}` : g.sentAt ? `Sent ${timeAgo(g.sentAt)}` : ''}</td>
                      <td className="py-3 pr-4">
                        {g.phone && g.rsvpStatus === 'pending' && rsvpAsked(e, g) ? (
                          <div className="flex justify-end gap-1.5">
                            <a href={`tel:+${g.phone}`} aria-label={`Call ${g.name}`} className="grid size-9 place-items-center rounded-lg border border-line hover:bg-[#f6eef3]"><Phone className="size-4" /></a>
                            <a href={whatsappUrl(g.phone, msg)} target="_blank" rel="noopener noreferrer" aria-label={`Remind ${g.name} on WhatsApp`} className="grid size-9 place-items-center rounded-lg border border-line hover:bg-[#f6eef3]"><MessageCircle className="size-4" /></a>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {comingNotes > 0 ? <p className="text-sm text-mute">{comingNotes} guest{comingNotes === 1 ? '' : 's'} left a message with their reply.</p> : null}
    </div>
  );
}
