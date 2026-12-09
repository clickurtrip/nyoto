import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, CheckCircle2, Circle, Phone, MessageCircle } from 'lucide-react';
import { getEventFor } from '@/lib/access';
import { eventStats, guestsOf } from '@/lib/events';
import { getDesign } from '@/lib/imaging/designs';
import { staleCount } from '@/lib/imaging/store';
import { dateMedium, timeAgo, whatsappUrl } from '@/lib/format';
import { rsvpAsked } from '@/lib/rsvp';
import { APP_URL } from '@/lib/config';
import { formatPhone } from '@/lib/phone';
import { ActivateButton } from '@/components/activate-button';
import { Badge, Card, CardHeader, EmptyState, LinkButton, ProgressBar, Stat } from '@/components/ui';

function minusDays(ymd: string, n: number) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10);
}

export default async function EventOverview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const got = await getEventFor(id);
  if (!got) notFound();
  const e = got.event;
  const st = eventStats(id);
  const design = getDesign(id);
  const stale = staleCount(id);
  const now = Date.now();
  const all = guestsOf(id);

  const steps = [
    { done: st.total > 0, title: 'Add your guests', body: 'Upload an Excel file, paste names, or type them in.', href: `/app/events/${id}/guests`, cta: st.total ? 'Manage guests' : 'Add guests' },
    { done: !!design, title: 'Check your card', body: 'Move the name and edit the text until it looks right.', href: `/app/events/${id}/design`, cta: 'Open designer' },
    { done: st.total > 0 && stale === 0 && !!design && all.every((g) => g.imageRev > 0), title: 'Make every invitation', body: stale ? `${stale} invitation${stale === 1 ? '' : 's'} need to be made or updated.` : 'Each guest gets their own image.', href: `/app/events/${id}/design`, cta: 'Make invitations' },
    { done: st.total > 0 && st.sent === st.total, title: 'Send on WhatsApp', body: `${st.sent} of ${st.total} sent.`, href: `/app/events/${id}/send`, cta: 'Start sending' },
    { done: st.total > 0 && st.pending === 0, title: 'Follow up', body: e.rsvpEnabled || st.pending > 0 ? `${st.pending} guest${st.pending === 1 ? '' : 's'} yet to reply.` : 'Replies are switched off for this event.', href: `/app/events/${id}/responses`, cta: 'See responses' },
  ];
  const next = steps.findIndex((s) => !s.done);
  const sendBy = e.eventDate ? minusDays(e.eventDate, 15) : null;

  const needNudge = all
    .filter((g) => g.rsvpStatus === 'pending' && rsvpAsked(e, g) && g.sendStatus === 'sent' && g.sentAt && now - g.sentAt > 3 * 86400000)
    .sort((a, b) => (a.openCount > 0 ? 1 : 0) - (b.openCount > 0 ? 1 : 0) || (a.sentAt ?? 0) - (b.sentAt ?? 0))
    .slice(0, 8);

  const funnel = [
    { label: 'Guests', n: st.total },
    { label: 'Sent', n: st.sent },
    { label: 'Opened', n: st.opened },
    { label: 'Replied', n: st.responded },
    { label: 'Coming', n: st.yes },
  ];

  return (
    <div className="space-y-6">
      {e.status === 'draft' ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#f2d48a] bg-marigold-soft p-5">
          <div className="max-w-xl">
            <p className="font-semibold text-[#6b4700]">This event is a draft</p>
            <p className="mt-1 text-sm text-[#6b4700]">You can add guests and design the card. Sending is locked and guest links will not open until you activate the event.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LinkButton href={`/app/events/new?draft=${id}`} variant="outline">Continue setup</LinkButton>
            <ActivateButton eventId={id} />
          </div>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Guests invited" value={st.total} sub={`${st.headcount} people in total`} />
        <Stat label="Opened their invitation" value={st.opened} sub={st.sent ? `${Math.round((st.opened / Math.max(1, st.sent)) * 100)}% of those sent` : 'Nothing sent yet'} tone="pink" />
        <Stat label="Replied" value={st.responded} sub={`${st.pending} still to reply`} />
        <Stat label="People coming" value={st.confirmedPax} sub={`${st.yes} ${st.yes === 1 ? "guest" : "guests"} said yes`} tone="green" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <Card>
          <CardHeader title="Getting this wedding ready" hint={sendBy ? `Most families send invitations at least 15 days ahead, so aim to finish by ${dateMedium(sendBy)}.` : 'Set the wedding date in Settings to see when to send by.'} />
          <ol className="divide-y divide-line">
            {steps.map((s, i) => (
              <li key={s.title} className={`flex items-start gap-3 px-5 py-4 ${i === next ? 'bg-rani-soft/40' : ''}`}>
                {s.done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-mehendi" /> : <Circle className={`mt-0.5 size-5 shrink-0 ${i === next ? 'text-rani' : 'text-[#cdbfd0]'}`} />}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{s.title}</div>
                  <div className="text-sm text-mute">{s.body}</div>
                </div>
                {i === next || s.done ? (
                  <Link href={s.href} className={`shrink-0 text-sm font-semibold ${i === next ? 'text-rani-deep' : 'text-mute hover:text-ink'}`}>
                    {s.cta} <ArrowRight className="inline size-3.5" />
                  </Link>
                ) : null}
              </li>
            ))}
          </ol>
        </Card>

        <Card>
          <CardHeader title="Where the invitations stand" />
          <div className="space-y-3.5 p-5">
            {funnel.map((f, i) => (
              <div key={f.label}>
                <div className="mb-1 flex items-baseline justify-between text-sm">
                  <span className="font-medium">{f.label}</span>
                  <span className="tabular text-mute">
                    <b className="text-ink">{f.n}</b>
                    {i > 0 && funnel[i - 1].n > 0 ? ` · ${Math.round((f.n / funnel[i - 1].n) * 100)}%` : ''}
                  </span>
                </div>
                <ProgressBar value={f.n} max={Math.max(1, st.total)} tone={i === 4 ? 'green' : i === 3 ? 'gold' : 'rani'} />
              </div>
            ))}
            {e.videoUrl ? (
              <div className="border-t border-line pt-3.5">
                <div className="mb-1 flex items-baseline justify-between text-sm">
                  <span className="font-medium">Played the video</span>
                  <span className="tabular text-mute"><b className="text-ink">{st.watched}</b>{st.opened > 0 ? ` · ${Math.round((st.watched / st.opened) * 100)}% of those who opened` : ''}</span>
                </div>
                <ProgressBar value={st.watched} max={Math.max(1, st.total)} tone="rani" />
              </div>
            ) : null}
            {st.total === 0 ? <p className="pt-1 text-sm text-mute">Numbers appear here once you add guests and start sending.</p> : null}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Worth a call or a nudge"
          hint="Sent more than 3 days ago and no reply yet. Guests who never opened the link come first."
          action={<LinkButton href={`/app/events/${id}/responses`} variant="outline" size="sm">See all responses</LinkButton>}
        />
        {needNudge.length === 0 ? (
          <EmptyState title={st.sent ? 'Nobody needs a nudge right now' : 'Nothing to chase yet'} body={st.sent ? 'Everyone sent more than 3 days ago has replied.' : 'Once you have sent invitations, guests who go quiet will show up here.'} />
        ) : (
          <ul className="divide-y divide-line">
            {needNudge.map((g) => {
              const link = `${APP_URL}/i/${g.token}`;
              const msg = `Dear ${g.name}, a gentle reminder about the wedding of ${e.coupleNames}. Your invitation is here, and we would love to know if you can join us: ${link}`;
              return (
                <li key={g.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{g.name}</div>
                    <div className="text-sm text-mute">
                      {formatPhone(g.phone) || 'No number'} · sent {timeAgo(g.sentAt)}
                    </div>
                  </div>
                  {g.openCount > 0 ? <Badge tone="amber">Opened, no reply</Badge> : <Badge tone="red">Not opened</Badge>}
                  {g.phone ? (
                    <div className="flex gap-1.5">
                      <a href={`tel:+${g.phone}`} aria-label={`Call ${g.name}`} className="grid size-9 place-items-center rounded-lg border border-line hover:bg-[#f6eef3]"><Phone className="size-4" /></a>
                      <a href={whatsappUrl(g.phone, msg)} target="_blank" rel="noopener noreferrer" aria-label={`Remind ${g.name} on WhatsApp`} className="grid size-9 place-items-center rounded-lg border border-line hover:bg-[#f6eef3]"><MessageCircle className="size-4" /></a>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
