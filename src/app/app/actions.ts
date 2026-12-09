'use server';
import { purgeEvent } from '@/lib/guest-files';
import fs from 'node:fs/promises';
import { eq, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db, filePath } from '@/lib/db';
import { designs, eventPhotos, events, guests, orders, orgs, users, views } from '@/lib/schema';
import { requireSession } from '@/lib/auth';
import { getEventFor } from '@/lib/access';
import { parseVideo, VIDEO_HELP } from '@/lib/video';
import { normalizePhone } from '@/lib/phone';
import { activateEvent, createDraftEvent, setDraftPlan } from '@/lib/events';
import { MAX_SELF_SERVE_GUESTS, planForGuests, quote, type BillingMode } from '@/lib/pricing';
import { BUILTIN_TEMPLATES } from '@/lib/imaging/templates';
import type { Ceremony } from '@/lib/types';
import { newId } from '@/lib/ids';

export type FormState = { error?: string; ok?: boolean } | undefined;

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

const eventSchema = z.object({
  coupleNames: z.string().trim().min(2, 'Enter the couple names, for example Priya & Rahul').max(80),
  title: opt(120),
  hostLine: opt(160),
  eventDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick the wedding date')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  eventTime: opt(60),
  venueName: opt(120),
  venueCity: opt(80),
  mapUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => v || null)
    .refine((v) => !v || /^https?:\/\//i.test(v), 'The map link must start with https://'),
  clientName: opt(100),
});

/** Step 1 of the wizard: creates the event as a draft, or updates the details of an existing draft. */
export async function saveDraftAction(eventId: string | null, fd: FormData): Promise<{ id?: string; error?: string }> {
  const s = await requireSession();
  const parsed = eventSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (s.org.kind === 'partner' && !d.clientName) return { error: 'Enter the client name' };
  if (!eventId) {
    if (s.org.maxEvents > 0) {
      const mine = db.select({ n: sql<number>`count(*)` }).from(events).where(eq(events.orgId, s.org.id)).get()!.n;
      if (mine >= s.org.maxEvents) return { error: `This account can have up to ${s.org.maxEvents} event${s.org.maxEvents === 1 ? '' : 's'}. Ask the person who gave you this login to raise the limit.` };
    }
    const id = await createDraftEvent(s.org, s.user.id, {
      title: d.title || d.coupleNames, clientName: d.clientName, coupleNames: d.coupleNames, hostLine: d.hostLine,
      eventDate: d.eventDate ?? null, eventTime: d.eventTime, venueName: d.venueName, venueCity: d.venueCity, mapUrl: d.mapUrl, templateKey: 'royal',
    });
    return { id };
  }
  const got = await getEventFor(eventId);
  if (!got) return { error: 'Event not found' };
  const e = got.event;
  const changedCard = d.coupleNames !== e.coupleNames || d.hostLine !== e.hostLine || (d.eventDate ?? null) !== e.eventDate || d.eventTime !== e.eventTime || d.venueName !== e.venueName || d.venueCity !== e.venueCity;
  db.update(events)
    .set({ coupleNames: d.coupleNames, title: d.title || d.coupleNames, hostLine: d.hostLine, eventDate: d.eventDate ?? null, eventTime: d.eventTime, venueName: d.venueName, venueCity: d.venueCity, mapUrl: d.mapUrl, clientName: d.clientName ?? e.clientName })
    .where(eq(events.id, eventId))
    .run();
  if (changedCard) db.update(guests).set({ imageRev: 0 }).where(eq(guests.eventId, eventId)).run();
  revalidatePath(`/app/events/${eventId}`, 'layout');
  return { id: eventId };
}

/** Wizard step 3: sets the guest limit (and so the plan) on a draft. */
export async function setPlanAction(eventId: string, guestCount: number): Promise<FormState> {
  const got = await getEventFor(eventId);
  if (!got) return { error: 'Event not found' };
  const n = Math.round(guestCount);
  if (!(n >= 1)) return { error: 'Enter how many guests you will invite' };
  if (n > MAX_SELF_SERVE_GUESTS) return { error: `For more than ${MAX_SELF_SERVE_GUESTS.toLocaleString('en-IN')} guests, please contact us for a custom plan` };
  if (got.event.status !== 'draft') return { error: 'Use the guest limit card in Settings to change an active event' };
  const have = db.select({ n: sql<number>`count(*)` }).from(guests).where(eq(guests.eventId, eventId)).get()!.n;
  if (n < have) return { error: `This event already has ${have} guests. Choose ${have} or more.` };
  setDraftPlan(eventId, n);
  return { ok: true };
}

/** Makes a draft live. Records the order and unlocks sending. */
export async function activateEventAction(eventId: string): Promise<FormState> {
  const got = await getEventFor(eventId);
  if (!got) return { error: 'Event not found' };
  activateEvent(got.session.org, eventId);
  revalidatePath(`/app/events/${eventId}`, 'layout');
  revalidatePath('/app');
  return { ok: true };
}

const ceremonySchema = z.array(
  z.object({
    id: z.string().max(40),
    name: z.string().trim().max(60),
    date: z.string().trim().max(10),
    time: z.string().trim().max(40),
    venue: z.string().trim().max(160),
    mapUrl: z.string().trim().max(500).optional(),
  }),
);

export async function updateEventAction(eventId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const got = await getEventFor(eventId);
  if (!got) return { error: 'Event not found' };
  const parsed = eventSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  let ceremonies: Ceremony[] = [];
  try {
    const c = ceremonySchema.safeParse(JSON.parse(String(fd.get('ceremonies') || '[]')));
    if (!c.success) return { error: 'One of the functions has a field that is too long' };
    ceremonies = c.data.filter((x) => x.name).map((x) => ({ ...x, id: x.id || newId() }));
  } catch {
    return { error: 'The functions list could not be read' };
  }
  const message = String(fd.get('messageTemplate') || '').slice(0, 2000);
  if (message && !message.includes('{link}')) return { error: 'The WhatsApp message must include {link}, so guests can open their invitation' };
  const rsvpDeadline = String(fd.get('rsvpDeadline') || '').trim();
  const changedCard =
    d.coupleNames !== got.event.coupleNames ||
    d.hostLine !== got.event.hostLine ||
    (d.eventDate ?? null) !== got.event.eventDate ||
    d.eventTime !== got.event.eventTime ||
    d.venueName !== got.event.venueName ||
    d.venueCity !== got.event.venueCity;
  db.update(events)
    .set({
      coupleNames: d.coupleNames,
      title: d.title || d.coupleNames,
      hostLine: d.hostLine,
      eventDate: d.eventDate ?? null,
      eventTime: d.eventTime,
      venueName: d.venueName,
      venueCity: d.venueCity,
      mapUrl: d.mapUrl,
      clientName: d.clientName ?? got.event.clientName,
      ceremonies: JSON.stringify(ceremonies),
      ...(message ? { messageTemplate: message } : {}),
      rsvpDeadline: /^\d{4}-\d{2}-\d{2}$/.test(rsvpDeadline) ? rsvpDeadline : null,
    })
    .where(eq(events.id, eventId))
    .run();
  if (changedCard) {
    // The couple, date or venue appear on the card, so every image needs to be re-made.
    const dz = db.select().from(designs).where(eq(designs.eventId, eventId)).get();
    if (dz) db.update(designs).set({ rev: dz.rev + 1, updatedAt: Date.now() }).where(eq(designs.id, dz.id)).run();
  }
  revalidatePath(`/app/events/${eventId}`, 'layout');
  return { ok: true };
}

export async function deleteEventAction(eventId: string, confirmName: string): Promise<FormState> {
  const got = await getEventFor(eventId);
  if (!got) return { error: 'Event not found' };
  if (confirmName.trim() !== got.event.coupleNames.trim()) return { error: 'The names you typed do not match' };
  const gs = db.select({ id: guests.id }).from(guests).where(eq(guests.eventId, eventId)).all();
  await purgeEvent(eventId);
  db.transaction((tx) => {
    const ids = gs.map((g) => g.id);
    for (let i = 0; i < ids.length; i += 400) tx.delete(views).where(inArray(views.guestId, ids.slice(i, i + 400))).run();
    tx.delete(guests).where(eq(guests.eventId, eventId)).run();
    tx.delete(designs).where(eq(designs.eventId, eventId)).run();
    tx.delete(eventPhotos).where(eq(eventPhotos.eventId, eventId)).run();
    tx.delete(events).where(eq(events.id, eventId)).run();
  });
  await fs.rm(filePath(`events/${eventId}`), { recursive: true, force: true }).catch(() => {});
  redirect('/app');
}

const accountSchema = z.object({
  orgName: z.string().trim().min(2, 'Enter a name').max(100),
  brandName: opt(100),
  brandColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Brand colour must look like #d81b60')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  phone: opt(30),
});

export async function updateAccountAction(_p: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  const parsed = accountSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  // The number also works as a login for the signed-in person.
  let loginPhone: string | null = null;
  if (d.phone) {
    const ph = normalizePhone(d.phone);
    if (!ph.ok) return { error: `Phone: ${ph.reason}. Enter it with the country code, for example +91 98765 43210.` };
    const other = db.select({ id: users.id }).from(users).where(eq(users.phone, ph.phone)).get();
    if (other && other.id !== s.user.id) return { error: 'Another account already uses this mobile number' };
    loginPhone = ph.phone;
  }
  db.update(users).set({ phone: loginPhone, notifyReplies: fd.get('notifyReplies') === 'on' }).where(eq(users.id, s.user.id)).run();
  db.update(orgs)
    .set({
      name: d.orgName,
      phone: d.phone,
      ...(s.org.kind === 'partner' ? { brandName: d.brandName, brandColor: d.brandColor ?? null } : {}),
    })
    .where(eq(orgs.id, s.org.id))
    .run();
  revalidatePath('/app', 'layout');
  return { ok: true };
}

/** Raises the guest limit of an event (for example after a guest list grows). Adds an order for the price difference. */
export async function upgradeGuestLimitAction(eventId: string, guests: number): Promise<FormState> {
  const got = await getEventFor(eventId);
  if (!got) return { error: 'Event not found' };
  const n = Math.round(guests);
  if (!(n > got.event.guestCap)) return { error: 'Choose a number higher than the current limit' };
  if (n > MAX_SELF_SERVE_GUESTS) return { error: 'For a bigger event, please contact us for a custom plan' };
  const org = got.session.org;
  const plan = planForGuests(n);
  const mode = org as { billingMode: BillingMode; discountPct: number; commissionPct: number };
  const before = quote(planForGuests(got.event.guestCap).packageId, mode, got.event.guestCap);
  const after = quote(plan.packageId, mode, plan.cap);
  const amount = Math.max(0, after.amount - before.amount);
  db.transaction((tx) => {
    tx.update(events).set({ guestCap: plan.cap, packageId: plan.packageId }).where(eq(events.id, eventId)).run();
    tx.insert(orders)
      .values({
        id: newId(), orgId: org.id, eventId, packageId: plan.packageId, billingMode: org.billingMode,
        listPrice: Math.max(0, after.listPrice - before.listPrice), discount: Math.max(0, after.discount - before.discount),
        commission: Math.max(0, after.commission - before.commission), amount, status: after.free ? 'free' : 'pending', createdAt: Date.now(),
      })
      .run();
  });
  revalidatePath(`/app/events/${eventId}`, 'layout');
  return { ok: true };
}

/** Saves (or clears) the single invitation video that every guest sees. */
export async function saveVideoAction(eventId: string, url: string): Promise<FormState & { kind?: string }> {
  const got = await getEventFor(eventId);
  if (!got) return { error: 'Event not found' };
  const text = url.trim().slice(0, 600);
  if (!text) {
    db.update(events).set({ videoUrl: null }).where(eq(events.id, eventId)).run();
    revalidatePath(`/app/events/${eventId}`, 'layout');
    return { ok: true };
  }
  const info = parseVideo(text);
  if (!info) return { error: `We could not read that link. ${VIDEO_HELP}` };
  db.update(events).set({ videoUrl: /^https?:\/\//i.test(text) ? text : `https://${text}` }).where(eq(events.id, eventId)).run();
  revalidatePath(`/app/events/${eventId}`, 'layout');
  return { ok: true, kind: info.label };
}

/** Shows or hides "Will you join us?" on every invitation of the event (guests can still be set one by one). */
export async function setRsvpEnabledAction(eventId: string, enabled: boolean): Promise<FormState> {
  const got = await getEventFor(eventId);
  if (!got) return { error: 'Event not found' };
  db.update(events).set({ rsvpEnabled: !!enabled }).where(eq(events.id, eventId)).run();
  revalidatePath(`/app/events/${eventId}`, 'layout');
  return { ok: true };
}
