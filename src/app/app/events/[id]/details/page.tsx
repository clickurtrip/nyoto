import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { getEventFor } from '@/lib/access';
import { db } from '@/lib/db';
import { guestFiles, guestTravel } from '@/lib/schema';
import { guestsOf } from '@/lib/events';
import { APP_URL } from '@/lib/config';
import { waStatus } from '@/lib/whatsapp';
import { GuestDetails, type DetailRow } from '@/components/guest-details';

export const metadata: Metadata = { title: 'Guest details' };

export default async function DetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const got = await getEventFor(id);
  if (!got) notFound();
  const e = got.event;
  const files = db.select().from(guestFiles).where(eq(guestFiles.eventId, id)).all();
  const travel = new Map(db.select().from(guestTravel).where(eq(guestTravel.eventId, id)).all().map((t) => [t.guestId, t]));
  const rows: DetailRow[] = guestsOf(id)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((g) => ({
      id: g.id, name: g.name, phone: g.phone, token: g.token, rsvp: g.rsvpStatus, via: g.rsvpVia as 'web' | 'whatsapp' | null,
      files: files.filter((f) => f.guestId === g.id).map((f) => ({ id: f.id, kind: f.kind, mime: f.mime, source: f.source, at: f.createdAt })),
      travel: travel.get(g.id) ? { mode: travel.get(g.id)!.mode, fromCity: travel.get(g.id)!.fromCity, arrivalAt: travel.get(g.id)!.arrivalAt, number: travel.get(g.id)!.number, note: travel.get(g.id)!.note } : null,
    }));
  const wa = waStatus();
  return (
    <GuestDetails
      eventId={id}
      baseUrl={APP_URL}
      couple={e.coupleNames}
      active={e.status === 'active'}
      collectAllowed={got.session.org.featCollect}
      collect={{ id: e.collectId, ticket: e.collectTicket, photo: e.collectPhoto }}
      wa={{ ready: wa.ready, number: wa.number, hasToken: wa.hasToken, hasPhoneId: wa.hasPhoneId, hasVerify: wa.hasVerify, hasSecret: wa.hasSecret, hasWaba: wa.hasWaba, template: wa.template, lang: wa.lang, webhook: `${APP_URL}/api/whatsapp/webhook` }}
      hasRsvpLine={e.messageTemplate.includes('{rsvp}')}
      rows={rows}
    />
  );
}
