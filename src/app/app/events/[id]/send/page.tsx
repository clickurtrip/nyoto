import { waStatus } from '@/lib/whatsapp';
import { WhatsAppSendPanel } from '@/components/whatsapp-send-panel';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getEventFor } from '@/lib/access';
import { guestsOf } from '@/lib/events';
import { APP_URL } from '@/lib/config';
import { dateMedium } from '@/lib/format';
import { rsvpAsked } from '@/lib/rsvp';
import { SendConsole, type SendGuest } from '@/components/send-console';
import { staleCount } from '@/lib/imaging/store';
import { Lock } from 'lucide-react';
import { Card, EmptyState } from '@/components/ui';
import { ActivateButton } from '@/components/activate-button';

export const metadata: Metadata = { title: 'Send invitations' };

export default async function SendPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const got = await getEventFor(id);
  if (!got) notFound();
  const e = got.event;
  if (e.status === 'draft') {
    return (
      <Card>
        <EmptyState
          icon={<Lock className="size-6" />}
          title="Sending is locked while this event is a draft"
          body="Activate the event when the card and guest list are ready. Nothing is sent until you start sending yourself."
          action={<ActivateButton eventId={id} />}
        />
      </Card>
    );
  }
  const rows: SendGuest[] = guestsOf(id)
    .sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name))
    .map((g) => ({ id: g.id, name: g.name, phone: g.phone, pax: g.pax, family: g.family, token: g.token, sent: g.sendStatus === 'sent', sentAt: g.sentAt, opened: g.openCount > 0, read: g.readAt != null, rsvp: g.rsvpStatus, asked: rsvpAsked(got.event, g) }));
  const wa = waStatus();
  return (
    <>
    {wa.ready && got.session.org.featWa && <WhatsAppSendPanel eventId={id} template={wa.template} />}
    <SendConsole
      eventId={id}
      baseUrl={APP_URL}
      waNumber={waStatus().ready ? waStatus().number : null}
      template={e.messageTemplate}
      vars={{ couple: e.coupleNames, date: dateMedium(e.eventDate), venue: e.venueName ?? '', host: e.hostLine ?? '' }}
      guests={rows}
      stale={staleCount(id)}
    />
    </>
  );
}
