import type { Metadata } from 'next';
import { requireSession } from '@/lib/auth';
import { aiEnabled } from '@/lib/ai-image';
import { BUILTIN_TEMPLATES } from '@/lib/imaging/templates';
import { NewEventWizard, type DraftInfo } from '@/components/new-event-wizard';
import { notFound, redirect } from 'next/navigation';
import { eq, sql } from 'drizzle-orm';
import { getEventFor } from '@/lib/access';
import { db } from '@/lib/db';
import { guests } from '@/lib/schema';
import { PageHeader } from '@/components/ui';

export const metadata: Metadata = { title: 'New event' };

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ draft?: string }> }) {
  const s = await requireSession();
  const { draft: draftId } = await searchParams;
  let draft: DraftInfo | undefined;
  if (draftId) {
    const got = await getEventFor(draftId);
    if (!got) notFound();
    if (got.event.status === 'active') redirect(`/app/events/${draftId}`);
    const e = got.event;
    const n = db.select({ n: sql<number>`count(*)` }).from(guests).where(eq(guests.eventId, e.id)).get()!.n;
    draft = { id: e.id, guestCap: e.guestCap, guestCount: n, defaults: { coupleNames: e.coupleNames, hostLine: e.hostLine, eventDate: e.eventDate, eventTime: e.eventTime, venueName: e.venueName, venueCity: e.venueCity, mapUrl: e.mapUrl, clientName: e.clientName } };
  }
  const templates = BUILTIN_TEMPLATES.map((t) => ({ key: t.key, name: t.name, blurb: t.blurb }));
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New event" sub={draft ? "Pick up where you left off." : "Four short steps. Your event is saved as a draft after the first one."} />
      <NewEventWizard partner={s.org.kind === 'partner'} templates={templates} aiEnabled={aiEnabled() && s.org.featAi} aiAccountOff={aiEnabled() && !s.org.featAi} draft={draft} billing={{ billingMode: s.org.billingMode, discountPct: s.org.discountPct, commissionPct: s.org.commissionPct }} />
    </div>
  );
}
