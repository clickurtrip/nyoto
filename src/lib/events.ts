import { and, eq, sql } from 'drizzle-orm';
import { db } from './db';
import { events, guests, orders, orgs, type Org } from './schema';
import { newId, newToken } from './ids';
import { DEFAULT_MESSAGE } from './format';
import { getPackage, planForGuests, quote, type BillingMode } from './pricing';
import { applyBuiltinDesign } from './imaging/designs';
import { normalizePhone } from './phone';

export type NewEventInput = {
  title: string;
  clientName?: string | null;
  coupleNames: string;
  hostLine?: string | null;
  eventDate?: string | null;
  eventTime?: string | null;
  venueName?: string | null;
  venueCity?: string | null;
  mapUrl?: string | null;
  templateKey: string;
};

/** Creates an event as a draft: details, a starting card and a default 500-guest limit. Nothing is billed or sendable yet. */
export async function createDraftEvent(org: Org, userId: string, input: NewEventInput) {
  const id = newId();
  const pkg = getPackage('family');
  db.insert(events)
    .values({
      id,
      orgId: org.id,
      createdBy: userId,
      title: input.title,
      clientName: input.clientName || null,
      coupleNames: input.coupleNames,
      hostLine: input.hostLine || null,
      eventDate: input.eventDate || null,
      eventTime: input.eventTime || null,
      venueName: input.venueName || null,
      venueCity: input.venueCity || null,
      mapUrl: input.mapUrl || null,
      messageTemplate: DEFAULT_MESSAGE,
      packageId: pkg.id,
      guestCap: pkg.guestCap,
      status: 'draft',
      createdAt: Date.now(),
    })
    .run();
  await applyBuiltinDesign(id, input.templateKey);
  return id;
}

/** Sets the guest limit and plan of a draft (before activation). */
export function setDraftPlan(eventId: string, guestCount: number) {
  const plan = planForGuests(guestCount);
  db.update(events).set({ guestCap: plan.cap, packageId: plan.packageId }).where(eq(events.id, eventId)).run();
  return plan;
}

/** Makes a draft live: records the order for the chosen plan and unlocks sending. */
export function activateEvent(org: Org, eventId: string) {
  const ev = db.select().from(events).where(eq(events.id, eventId)).get();
  if (!ev || ev.status === 'active') return;
  const q = quote(ev.packageId, org as { billingMode: BillingMode; discountPct: number; commissionPct: number }, ev.guestCap);
  db.transaction((tx) => {
    tx.update(events).set({ status: 'active' }).where(eq(events.id, eventId)).run();
    tx.insert(orders)
      .values({
        id: newId(), orgId: org.id, eventId, packageId: ev.packageId, billingMode: org.billingMode,
        listPrice: q.listPrice, discount: q.discount, commission: q.commission, amount: q.amount,
        status: q.free ? 'free' : 'pending', createdAt: Date.now(),
      })
      .run();
  });
}

export type GuestInput = { name: string; phone?: string | null; pax?: number | null; family?: boolean | null; group?: string | null; notes?: string | null; address?: string | null; table?: string | null };

export type AddResult = { added: number; skippedDuplicates: number; skippedOverCap: number; badPhones: number };

/** Adds guests to an event, skipping duplicates (same phone, or same name without a phone) and respecting the package cap. */
export function addGuests(eventId: string, cap: number, items: GuestInput[]): AddResult {
  const existing = db.select({ name: guests.name, phone: guests.phone }).from(guests).where(eq(guests.eventId, eventId)).all();
  const phones = new Set(existing.filter((g) => g.phone).map((g) => g.phone as string));
  const names = new Set(existing.filter((g) => !g.phone).map((g) => g.name.trim().toLowerCase()));
  let count = existing.length;
  const res: AddResult = { added: 0, skippedDuplicates: 0, skippedOverCap: 0, badPhones: 0 };
  const rows: (typeof guests.$inferInsert)[] = [];
  for (const it of items) {
    const name = (it.name || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!name) continue;
    let phone: string | null = null;
    if (it.phone && String(it.phone).trim()) {
      const p = normalizePhone(it.phone);
      if (p.ok) phone = p.phone;
      else res.badPhones++;
    }
    if (phone ? phones.has(phone) : names.has(name.toLowerCase())) {
      res.skippedDuplicates++;
      continue;
    }
    if (count >= cap) {
      res.skippedOverCap++;
      continue;
    }
    if (phone) phones.add(phone);
    else names.add(name.toLowerCase());
    count++;
    rows.push({
      id: newId(),
      eventId,
      token: newToken(),
      name,
      phone,
      pax: Math.min(50, Math.max(1, Math.round(Number(it.pax) || 1))),
      family: !!it.family,
      groupName: it.group ? String(it.group).trim().slice(0, 60) || null : null,
      notes: it.notes ? String(it.notes).slice(0, 300) : null,
      address: it.address ? String(it.address).replace(/[ \t]+/g, ' ').trim().slice(0, 300) || null : null,
      tableNo: it.table ? String(it.table).trim().slice(0, 40) || null : null,
      createdAt: Date.now(),
    });
  }
  if (rows.length) {
    db.transaction((tx) => {
      for (let i = 0; i < rows.length; i += 100) tx.insert(guests).values(rows.slice(i, i + 100)).run();
    });
  }
  res.added = rows.length;
  return res;
}

export type EventStats = {
  total: number;
  headcount: number;
  sent: number;
  opened: number;
  watched: number;
  responded: number;
  yes: number;
  no: number;
  maybe: number;
  pending: number; // asked to reply, and have not
  confirmedPax: number;
  neverSent: number;
};

export function eventStats(eventId: string): EventStats {
  const flag = db.select({ v: events.rsvpEnabled }).from(events).where(eq(events.id, eventId)).get()?.v === false ? 0 : 1;
  const asked = sql`(case when ${guests.rsvpMode}='on' then 1 when ${guests.rsvpMode}='off' then 0 else ${flag} end)`;
  const r = db
    .select({
      total: sql<number>`count(*)`,
      headcount: sql<number>`coalesce(sum(${guests.pax}),0)`,
      sent: sql<number>`coalesce(sum(case when ${guests.sendStatus}='sent' then 1 else 0 end),0)`,
      opened: sql<number>`coalesce(sum(case when ${guests.openCount}>0 then 1 else 0 end),0)`,
      pendingAsked: sql<number>`coalesce(sum(case when ${asked}=1 and ${guests.rsvpStatus}='pending' then 1 else 0 end),0)`,
      watched: sql<number>`coalesce(sum(case when ${guests.videoPlayAt} is not null then 1 else 0 end),0)`,
      yes: sql<number>`coalesce(sum(case when ${guests.rsvpStatus}='yes' then 1 else 0 end),0)`,
      no: sql<number>`coalesce(sum(case when ${guests.rsvpStatus}='no' then 1 else 0 end),0)`,
      maybe: sql<number>`coalesce(sum(case when ${guests.rsvpStatus}='maybe' then 1 else 0 end),0)`,
      confirmedPax: sql<number>`coalesce(sum(case when ${guests.rsvpStatus}='yes' then coalesce(${guests.rsvpPax},${guests.pax}) else 0 end),0)`,
    })
    .from(guests)
    .where(eq(guests.eventId, eventId))
    .get()!;
  const responded = r.yes + r.no + r.maybe;
  const { pendingAsked, ...rest } = r;
  return { ...rest, responded, pending: pendingAsked, neverSent: r.total - r.sent };
}

export function orgOverview(orgId: string) {
  const evs = db.select().from(events).where(eq(events.orgId, orgId)).all();
  const rows = evs.map((e) => ({ event: e, stats: eventStats(e.id) }));
  const ords = db.select().from(orders).where(eq(orders.orgId, orgId)).all();
  return { rows, orders: ords };
}

export function getOrg(id: string) {
  return db.select().from(orgs).where(eq(orgs.id, id)).get();
}

export function guestsOf(eventId: string) {
  return db.select().from(guests).where(eq(guests.eventId, eventId)).all();
}

export function guestIn(eventId: string, guestId: string) {
  return db.select().from(guests).where(and(eq(guests.eventId, eventId), eq(guests.id, guestId))).get();
}
