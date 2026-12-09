import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { getEventFor } from '@/lib/access';
import { dateLong, daysUntil } from '@/lib/format';
import { Badge, StatusBadge } from '@/components/ui';
import { EventTabs } from '@/components/event-tabs';

export const dynamic = 'force-dynamic';

export default async function EventLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const got = await getEventFor(id);
  if (!got) notFound();
  const { event: e, session } = got;
  const days = daysUntil(e.eventDate);
  return (
    <>
      <Link href="/app" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-mute hover:text-ink">
        <ChevronLeft className="size-4" /> {session.org.kind === 'partner' ? 'All clients and events' : 'All events'}
      </Link>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          {session.org.kind === 'partner' && e.clientName ? <div className="mb-1 text-sm font-semibold text-rani-deep">{e.clientName}</div> : null}
          <h1 className="font-display text-3xl leading-tight text-night md:text-4xl">{e.coupleNames}</h1>
          <p className="mt-1 text-[15px] text-mute">
            {e.eventDate ? dateLong(e.eventDate) : 'Wedding date not set'}
            {e.venueName ? ` · ${e.venueName}` : ''}
            {e.venueCity ? `, ${e.venueCity}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={e.status} />
          {days !== null && days >= 0 ? <Badge tone={days <= 30 ? 'amber' : 'gray'}>{days === 0 ? 'Today' : `${days} days to go`}</Badge> : null}
        </div>
      </header>
      <EventTabs eventId={e.id} />
      {children}
    </>
  );
}
