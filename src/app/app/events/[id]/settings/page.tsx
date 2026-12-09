import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getEventFor } from '@/lib/access';
import { parseCeremonies } from '@/lib/format';
import { DeleteEvent, EventSettingsForm } from '@/components/event-forms';
import { Card, CardHeader } from '@/components/ui';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { guests } from '@/lib/schema';
import { GalleryCard } from '@/components/gallery-card';
import { MAX_GALLERY, photosOf } from '@/lib/gallery';
import { RsvpSwitchCard } from '@/components/rsvp-switch-card';
import { VideoCard } from '@/components/video-card';
import { GuestLimitCard } from '@/components/guest-limit-card';

export const metadata: Metadata = { title: 'Event settings' };

export default async function SettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const got = await getEventFor(id);
  if (!got) notFound();
  const e = got.event;
  const used = db.select({ n: sql<number>`count(*)` }).from(guests).where(eq(guests.eventId, id)).get()!.n;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <EventSettingsForm
        eventId={id}
        partner={got.session.org.kind === 'partner'}
        defaults={{ coupleNames: e.coupleNames, title: e.title, hostLine: e.hostLine, eventDate: e.eventDate, eventTime: e.eventTime, venueName: e.venueName, venueCity: e.venueCity, mapUrl: e.mapUrl, clientName: e.clientName }}
        ceremonies={parseCeremonies(e.ceremonies)}
        messageTemplate={e.messageTemplate}
        rsvpDeadline={e.rsvpDeadline}
      />
      <RsvpSwitchCard eventId={id} initial={e.rsvpEnabled} hidden={db.select({ n: sql<number>`count(*)` }).from(guests).where(and(eq(guests.eventId, id), sql`${guests.rsvpMode} is not null`)).get()!.n} />
      <GalleryCard eventId={id} initial={photosOf(id).map((p) => p.id)} max={MAX_GALLERY} />
      <VideoCard eventId={id} initial={e.videoUrl ?? ''} />
      <GuestLimitCard eventId={id} cap={e.guestCap} used={used} billing={{ billingMode: got.session.org.billingMode, discountPct: got.session.org.discountPct, commissionPct: got.session.org.commissionPct }} />
      <Card className="border-[#efc4c8]">
        <CardHeader title="Delete this event" hint="Removes the guests, replies and invitation images for good." />
        <div className="p-5"><DeleteEvent eventId={id} coupleNames={e.coupleNames} /></div>
      </Card>
    </div>
  );
}
