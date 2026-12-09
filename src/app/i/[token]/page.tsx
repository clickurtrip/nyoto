import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { APP_NAME, APP_URL } from '@/lib/config';
import { dateLong, dateMedium, parseCeremonies } from '@/lib/format';
import { designRev, loadInvite, mapsLink } from '@/lib/public';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { guestTravel } from '@/lib/schema';
import { filesOfGuest } from '@/lib/guest-files';
import { rsvpLink } from '@/lib/whatsapp';
import { rsvpAsked } from '@/lib/rsvp';
import { RsvpPanel } from './rsvp-panel';
import { GuestDocs } from './guest-docs';
import { VideoPanel } from './video-panel';
import { ForgetPanel } from './forget-panel';
import Link from 'next/link';
import { GalleryPanel } from './gallery-panel';
import { photosOf } from '@/lib/gallery';
import { parseVideo } from '@/lib/video';

export const dynamic = 'force-dynamic';

type P = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const inv = loadInvite((await params).token);
  if (!inv) return { title: 'Invitation', robots: { index: false } };
  const { event, guest } = inv;
  const v = `${designRev(event.id)}-${guest.imageRev}`;
  const title = `${guest.name}, you are invited to ${event.coupleNames}'s wedding`;
  const desc = [event.eventDate ? dateLong(event.eventDate) : '', event.venueName, event.venueCity].filter(Boolean).join(' · ');
  const img = `${APP_URL}/i/${guest.token}/og.jpg?v=${v}`;
  return {
    title, description: desc, robots: { index: false, follow: false },
    openGraph: { title, description: desc, type: 'website', images: [{ url: img, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, description: desc, images: [img] },
  };
}

export default async function InvitePage({ params }: P) {
  const { token } = await params;
  const inv = loadInvite(token);
  if (!inv) notFound();
  const { event, guest, org } = inv;
  const color = /^#[0-9a-f]{6}$/i.test(org.brandColor || '') ? org.brandColor! : '#b8236b';
  const v = `${designRev(event.id)}-${guest.imageRev}`;
  const ceremonies = parseCeremonies(event.ceremonies);
  const map = mapsLink(event);
  const canCal = !!event.eventDate || ceremonies.some((c) => c.date);
  const kinds = ([event.collectPhoto ? 'photo' : null, event.collectId ? 'id' : null, event.collectTicket ? 'ticket' : null].filter(Boolean)) as ('photo' | 'id' | 'ticket')[];
  const files = kinds.length ? filesOfGuest(guest.id).filter((f) => kinds.includes(f.kind)).map((f) => ({ id: f.id, kind: f.kind, mime: f.mime })) : [];
  const travel = event.collectTicket ? db.select().from(guestTravel).where(eq(guestTravel.guestId, guest.id)).get() ?? null : null;
  const asked = rsvpAsked(event, guest);
  const wa = asked ? rsvpLink(token) : null;
  const video = parseVideo(event.videoUrl);
  const photos = photosOf(event.id).map((p) => p.id);
  const brand = org.kind === 'partner' && org.brandName ? org.brandName : null;

  return (
    <main className="mx-auto min-h-dvh max-w-[520px] px-4 pb-12 pt-6" style={{ background: '#fbf6f9' }}>
      <p className="mb-3 text-center text-sm text-[#6d5a73]">Invitation for {guest.name}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/i/${token}/card.jpg?v=${v}`} alt={`Wedding invitation of ${event.coupleNames} for ${guest.name}`}
        width={1080} height={1440} className="h-auto w-full rounded-2xl shadow-[0_10px_40px_-12px_rgba(60,20,70,.35)]" />
      <div className="mt-3 flex gap-2">
        <a href={`/i/${token}/card.jpg`} download={`invitation-${event.coupleNames.replace(/\W+/g, '-')}.jpg`}
          className="flex h-11 flex-1 items-center justify-center rounded-xl border border-[#e6d9e2] bg-white text-sm font-semibold">Save card</a>
        {canCal && <a href={`/i/${token}/cal.ics`}
          className="flex h-11 flex-1 items-center justify-center rounded-xl border border-[#e6d9e2] bg-white text-sm font-semibold">Add to calendar</a>}
        {map && <a href={map} target="_blank" rel="noopener noreferrer"
          className="flex h-11 flex-1 items-center justify-center rounded-xl text-sm font-semibold text-white" style={{ background: color }}>Get directions</a>}
      </div>

      {photos.length > 0 && <GalleryPanel token={token} ids={photos} />}

      {video && <VideoPanel token={token} video={video} color={color} />}

      {ceremonies.length > 0 && (
        <section aria-labelledby="prog-h" className="mt-6 rounded-2xl border border-[#e6d9e2] bg-white p-5">
          <h2 id="prog-h" className="text-lg font-semibold">Programme</h2>
          <ul className="mt-3 divide-y divide-[#f0e6ee]">
            {ceremonies.map((c) => (
              <li key={c.id} className="py-3">
                <p className="font-semibold">{c.name}</p>
                <p className="text-sm text-[#6d5a73]">{[dateMedium(c.date), c.time].filter(Boolean).join(', ')}</p>
                {c.venue && <p className="text-sm text-[#6d5a73]">{c.venue}</p>}
                {c.mapUrl && /^https?:\/\//.test(c.mapUrl) && (
                  <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold underline" style={{ color }}>Open map</a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {asked && <div className="mt-6">
        <RsvpPanel token={token} maxPax={guest.family ? 20 : Math.max(1, guest.pax)} family={guest.family} initial={guest.rsvpStatus} initialPax={guest.rsvpPax}
          color={color} deadline={event.rsvpDeadline ? dateMedium(event.rsvpDeadline) : null} />
      </div>}

      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" className="mt-3 flex h-12 items-center justify-center rounded-xl border border-[#e6d9e2] bg-white text-[15px] font-semibold">
          Prefer WhatsApp? Reply in chat
        </a>
      )}

      {kinds.length > 0 && (
        <div className="mt-6">
          <GuestDocs token={token} couple={event.coupleNames} kinds={kinds} files={files} travel={travel ? { mode: travel.mode, fromCity: travel.fromCity, arrivalAt: travel.arrivalAt, number: travel.number, note: travel.note } : null} consented={!!guest.docsConsentAt} color={color} />
        </div>
      )}

      <footer className="mt-8 text-center text-xs text-[#8a7790]">
        {brand ? `Invitation by ${brand}` : `Made with ${APP_NAME}`}
        <div className="mt-2 flex items-center justify-center gap-3">
          <Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
          <Link href="/terms" className="underline underline-offset-2">Terms</Link>
        </div>
        <ForgetPanel token={token} />
      </footer>
    </main>
  );
}
