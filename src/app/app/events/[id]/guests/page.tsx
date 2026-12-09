import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getEventFor } from '@/lib/access';
import { guestsOf } from '@/lib/events';
import { rsvpAsked } from '@/lib/rsvp';
import { GuestManager, type GuestRow } from '@/components/guest-manager';
import { APP_URL } from '@/lib/config';

export const metadata: Metadata = { title: 'Guests' };

export default async function GuestsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const got = await getEventFor(id);
  if (!got) notFound();
  const rows: GuestRow[] = guestsOf(id)
    .sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name))
    .map((g) => ({
      id: g.id,
      name: g.name,
      phone: g.phone,
      pax: g.pax,
      family: g.family,
      group: g.groupName,
      address: g.address,
      table: g.tableNo,
      sent: g.sendStatus === 'sent',
      opened: g.openCount > 0,
      rsvp: g.rsvpStatus,
      rsvpMode: g.rsvpMode,
      asked: rsvpAsked(got.event, g),
      token: g.token,
    }));
  return <GuestManager eventId={id} cap={got.event.guestCap} baseUrl={APP_URL} initial={rows} />;
}
