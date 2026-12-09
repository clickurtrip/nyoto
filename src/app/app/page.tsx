import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CalendarHeart, Plus, Search } from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { orgOverview } from '@/lib/events';
import { dateMedium, daysUntil } from '@/lib/format';
import { Badge, Card, StatusBadge, EmptyState, LinkButton, PageHeader, ProgressBar, Stat } from '@/components/ui';
import { inr } from '@/lib/pricing';

export const metadata: Metadata = { title: 'Events' };

export default async function AppHome({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const s = await requireSession();
  const { q } = await searchParams;
  const { rows, orders } = orgOverview(s.org.id);
  const isPartner = s.org.kind === 'partner';
  const term = (q || '').trim().toLowerCase();
  const shown = term
    ? rows.filter((r) => `${r.event.coupleNames} ${r.event.clientName ?? ''} ${r.event.venueCity ?? ''}`.toLowerCase().includes(term))
    : rows;
  shown.sort((a, b) => (a.event.eventDate ?? '9999').localeCompare(b.event.eventDate ?? '9999'));

  const totalGuests = rows.reduce((n, r) => n + r.stats.total, 0);
  const totalSent = rows.reduce((n, r) => n + r.stats.sent, 0);
  const commission = orders.reduce((n, o) => n + o.commission, 0);
  const saved = orders.reduce((n, o) => n + o.discount, 0);

  return (
    <>
      <PageHeader
        title={isPartner ? 'Clients and events' : 'Your events'}
        sub={isPartner ? 'Every wedding you are sending invitations for.' : 'Create an event, add your guests, and send each one their own invitation.'}
        actions={
          <LinkButton href="/app/events/new" variant="accent">
            <Plus className="size-4" /> New event
          </LinkButton>
        }
      />

      {isPartner && rows.length > 0 ? (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Events" value={rows.length} />
          <Stat label="Guests" value={totalGuests.toLocaleString('en-IN')} />
          <Stat label="Invitations sent" value={totalSent.toLocaleString('en-IN')} tone="green" />
          {s.org.billingMode === 'commission' ? (
            <Stat label="Commission earned" value={inr(commission)} tone="gold" sub="Across all events" />
          ) : s.org.billingMode === 'discount' ? (
            <Stat label="Saved with partner discount" value={inr(saved)} tone="gold" />
          ) : (
            <Stat label="Plan" value="Early access" sub="Free for now" tone="pink" />
          )}
        </div>
      ) : null}

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarHeart className="size-6" />}
            title="Create your first event"
            body="Pick a card design, add the guest list, and every guest gets an invitation with their own name on it."
            action={
              <LinkButton href="/app/events/new" variant="accent">
                <Plus className="size-4" /> New event
              </LinkButton>
            }
          />
        </Card>
      ) : (
        <>
          {isPartner && rows.length > 4 ? (
            <form className="mb-4 max-w-sm">
              <label className="relative block">
                <span className="sr-only">Search events</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" />
                <input name="q" defaultValue={q} placeholder="Search by client, couple or city" className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-3 text-sm focus:border-rani focus:outline-none focus:ring-2 focus:ring-rani/20" />
              </label>
            </form>
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            {shown.map(({ event: e, stats: st }) => {
              const days = daysUntil(e.eventDate);
              return (
                <Link key={e.id} href={e.status === 'draft' ? `/app/events/new?draft=${e.id}` : `/app/events/${e.id}`} className="group block">
                  <Card className="p-5 transition-shadow group-hover:shadow-[var(--shadow-lift)]">
                    <div className="flex items-start gap-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/events/${e.id}/design/preview?w=240`} alt="" loading="lazy" width={72} height={96} className="h-24 w-[4.5rem] shrink-0 rounded-lg bg-[#f1e7ee] object-cover ring-1 ring-line" />
                      <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                      <div className="min-w-0">
                        {isPartner && e.clientName ? <div className="mb-1 text-xs font-semibold text-rani-deep">{e.clientName}</div> : null}
                        <div className="mb-1"><StatusBadge status={e.status} /></div>
                        <h2 className="truncate font-display text-2xl text-night">{e.coupleNames}</h2>
                        <p className="mt-0.5 text-sm text-mute">
                          {e.eventDate ? dateMedium(e.eventDate) : 'Date not set'}
                          {e.venueCity ? ` · ${e.venueCity}` : ''}
                        </p>
                      </div>
                      {days !== null && days >= 0 ? <Badge tone={days <= 20 ? 'amber' : 'gray'} className="shrink-0">{days === 0 ? 'Today' : `${days} days to go`}</Badge> : days !== null ? <Badge>Done</Badge> : null}
                      </div>
                    </div>
                    <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                      <Mini label="Guests" value={st.total} />
                      <Mini label="Opened" value={st.opened} />
                      <Mini label="Coming" value={st.confirmedPax} sub="people" />
                    </div>
                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-xs text-mute">
                        <span>Sent</span>
                        <span className="tabular">{st.sent} of {st.total}</span>
                      </div>
                      <ProgressBar value={st.sent} max={st.total} />
                    </div>
                    <div className="mt-4 flex items-center justify-end gap-1 text-sm font-semibold text-rani-deep">
                      {e.status === 'draft' ? 'Finish setup' : 'Open'} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
          {shown.length === 0 ? <p className="py-10 text-center text-mute">No events match “{q}”.</p> : null}
        </>
      )}
    </>
  );
}

function Mini({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="rounded-xl bg-[#faf3f7] px-2 py-2.5">
      <div className="tabular font-display text-2xl leading-none text-night">{value}</div>
      <div className="mt-1 text-xs text-mute">{sub ? `${label} (${sub})` : label}</div>
    </div>
  );
}
