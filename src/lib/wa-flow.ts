import { eq, like, lt, or } from 'drizzle-orm';
import { db } from './db';
import { events, guestTravel, guests, waSeen, type EventRow, type Guest } from './schema';
import { APP_URL } from './config';
import { dateLong } from './format';
import { allow } from './rate-limit';
import { KINDS, filesOfGuest, saveGuestFile, UploadError, type Kind } from './guest-files';
import { recordRsvp, maxPaxFor, rsvpAsked, type RsvpStatus } from './rsvp';
import { downloadMedia, sendButtons, sendText } from './whatsapp';

export type WaMessage = {
  id: string;
  from: string;
  type: string;
  text?: { body?: string };
  interactive?: { button_reply?: { id?: string }; list_reply?: { id?: string } };
  button?: { payload?: string };
  image?: { id?: string; mime_type?: string };
  document?: { id?: string; mime_type?: string; filename?: string };
};

const KIND_BUTTON: Record<Kind, string> = { id: 'Share ID card', ticket: 'Share ticket', photo: 'Share my photo' };

function markSeen(id: string): boolean {
  const r = db.insert(waSeen).values({ id, at: Date.now() }).onConflictDoNothing().run();
  if (Math.random() < 0.02) db.delete(waSeen).where(lt(waSeen.at, Date.now() - 2 * 86400000)).run();
  return r.changes > 0;
}

function activeEvent(id: string): EventRow | undefined {
  const e = db.select().from(events).where(eq(events.id, id)).get();
  return e && e.status === 'active' ? e : undefined;
}

function guestsForPhone(from: string): Guest[] {
  const tail = from.slice(-10);
  const rows = db.select().from(guests).where(or(eq(guests.phone, from), eq(guests.waFrom, from), like(guests.phone, `%${tail}`))).all();
  const ok = rows.filter((g) => !!activeEvent(g.eventId));
  return ok.sort((a, b) => Math.max(b.waAt ?? 0, b.sentAt ?? 0) - Math.max(a.waAt ?? 0, a.sentAt ?? 0));
}

function findGuest(from: string, text: string, replyId: string | null): Guest | undefined {
  const code = /\bRSVP\s+([a-z0-9]{8,20})\b/i.exec(text)?.[1]?.toLowerCase();
  if (code) {
    const g = db.select().from(guests).where(eq(guests.token, code)).get();
    return g && activeEvent(g.eventId) ? g : undefined;
  }
  const gid = replyId?.split(':')[2];
  if (gid) {
    const g = db.select().from(guests).where(eq(guests.id, gid)).get();
    if (g && activeEvent(g.eventId)) return g;
  }
  return guestsForPhone(from)[0];
}

const enabledKinds = (e: EventRow): Kind[] => [e.collectId ? 'id' : null, e.collectTicket ? 'ticket' : null, e.collectPhoto ? 'photo' : null].filter((k): k is Kind => !!k);
const firstName = (g: Guest) => g.name.replace(/^(mr|mrs|ms|dr|shri|smt)\.?\s+/i, '').split(/\s|&/)[0] || g.name;
const link = (g: Guest) => `${APP_URL}/i/${g.token}`;
const setState = (g: Guest, state: string | null) => db.update(guests).set({ waState: state }).where(eq(guests.id, g.id)).run();

async function safe(p: Promise<void>) {
  try { await p; } catch (e) { console.error('[whatsapp]', (e as Error).message); }
}

async function askRsvp(to: string, g: Guest, e: EventRow) {
  if (!rsvpAsked(e, g)) {
    // This event (or this guest) is not asked to reply: just share the invitation.
    await sendText(to, `Namaste ${firstName(g)}! 🙏\n\nYour invitation to ${e.coupleNames}'s wedding is here:\n${link(g)}`);
    return;
  }
  const when = [e.eventDate ? dateLong(e.eventDate) : '', e.venueName].filter(Boolean).join(' at ');
  await sendButtons(to, `Namaste ${firstName(g)}! 🙏\n\n${e.coupleNames}'s wedding${when ? `: ${when}` : ''}.\n\nWill you be joining us?`, [
    { id: `rsvp:yes:${g.id}`, title: "Yes, we'll come" },
    { id: `rsvp:maybe:${g.id}`, title: 'Maybe' },
    { id: `rsvp:no:${g.id}`, title: "Can't make it" },
  ]);
}

async function offerCollect(to: string, g: Guest, e: EventRow, skip?: Kind) {
  const kinds = enabledKinds(e).filter((k) => k !== skip && (KINDS[k].max > filesOfGuest(g.id, k).length || k === 'photo'));
  const todo = kinds.filter((k) => filesOfGuest(g.id, k).length === 0);
  if (!todo.length) return false;
  await sendButtons(to, `To help with the arrangements, you can share these now. You can also do it later from your invitation page:\n${link(g)}`, todo.map((k) => ({ id: `col:${k}:${g.id}`, title: KIND_BUTTON[k] })));
  return true;
}

async function afterRsvp(to: string, g: Guest, e: EventRow, status: RsvpStatus, pax: number | null) {
  setState(g, null);
  if (status === 'no') {
    await sendText(to, `Thank you for letting us know, ${firstName(g)}. You will be missed. 🙏\n\nIf your plans change, just send us "YES".`);
    return;
  }
  const who = status === 'yes' ? `We are delighted! ${pax && pax > 1 ? `We have you down for ${pax} people.` : 'We have you down.'}` : 'Thank you. We have noted "maybe". Please let us know when you can.';
  await sendText(to, `${who} 🎉`);
  await offerCollect(to, g, e);
}

async function instructions(to: string, kind: Kind) {
  const privacy = 'Only the hosts can see it, and it is used only for the wedding arrangements.';
  const text: Record<Kind, string> = {
    id: `Please send a clear photo or PDF of your ID card (Aadhaar, passport or driving licence). You can send the front and back as separate photos.\n\n${privacy}\n\nType DONE when you have finished.`,
    ticket: `Please send a photo or PDF of your travel ticket. You can also type your arrival date, time and flight or train number, for example: "Arriving 30 Dec, 6 pm, AI 101".\n\n${privacy}\n\nType DONE when you have finished.`,
    photo: 'Please send one clear photo of yourself (or your family). It will be shared only with the hosts.',
  };
  await sendText(to, text[kind]);
}

function saveTravelNote(g: Guest, note: string) {
  const n = note.trim().slice(0, 300);
  if (!n) return;
  const prev = db.select().from(guestTravel).where(eq(guestTravel.guestId, g.id)).get();
  if (prev) db.update(guestTravel).set({ note: n, updatedAt: Date.now() }).where(eq(guestTravel.guestId, g.id)).run();
  else db.insert(guestTravel).values({ guestId: g.id, eventId: g.eventId, note: n, updatedAt: Date.now() }).run();
}

const YES = /^(yes|y|yeah|yep|haan|ha|han|ok|okay|sure|coming|1)$/i;
const NO = /^(no|n|nahi|nahin|nope|cant|can't|2)$/i;
const MAYBE = /^(maybe|may be|not sure|3)$/i;

/** Handles one inbound WhatsApp message from a guest. Never throws: failures are logged. */
export async function handleMessage(m: WaMessage): Promise<void> {
  if (!markSeen(m.id)) return;
  const from = m.from.replace(/\D/g, '');
  if (!from) return;
  const text = m.type === 'text' ? (m.text?.body || '').trim() : '';
  const replyId = m.type === 'interactive' ? m.interactive?.button_reply?.id ?? m.interactive?.list_reply?.id ?? null : m.type === 'button' ? m.button?.payload ?? null : null;

  let g = findGuest(from, text, replyId);
  if (!g) {
    await safe(sendText(from, 'Hello! We could not find your invitation. Please open the invitation message you received and tap the WhatsApp reply link in it.'));
    return;
  }
  if (!allow(`wa:${g.id}`, 80, 60 * 60 * 1000)) return;
  const e = activeEvent(g.eventId)!;
  const patch: Partial<Guest> = { waAt: Date.now() };
  if (g.phone !== from && g.waFrom !== from) patch.waFrom = from;
  db.update(guests).set(patch).where(eq(guests.id, g.id)).run();
  g = { ...g, ...patch };
  const kinds = enabledKinds(e);

  try {
    // ----- button taps -----
    if (replyId) {
      const [type, val] = replyId.split(':');
      if (type === 'rsvp' && (val === 'yes' || val === 'no' || val === 'maybe')) return rsvpAsked(e, g) ? await finishOrAskCount(from, g, e, val) : await askRsvp(from, g, e);
      if (type === 'col' && (val === 'id' || val === 'ticket' || val === 'photo') && kinds.includes(val)) {
        setState(g, val);
        return await instructions(from, val);
      }
    }

    // ----- photos and documents -----
    if (m.type === 'image' || m.type === 'document') {
      const kind: Kind | null = g.waState === 'id' || g.waState === 'ticket' || g.waState === 'photo' ? g.waState : kinds.length === 1 ? kinds[0] : null;
      if (!kind || !kinds.includes(kind)) {
        if (!kinds.length) return await sendText(from, 'Thank you! We are not collecting any documents for this event.');
        await sendButtons(from, 'Thank you! Please tell us what you are sending, then send the file again.', kinds.slice(0, 3).map((k) => ({ id: `col:${k}:${g.id}`, title: KIND_BUTTON[k] })));
        return;
      }
      const media = m.type === 'image' ? m.image : m.document;
      if (!media?.id) return;
      let media2;
      try {
        media2 = await downloadMedia(media.id);
      } catch (err) {
        const big = (err as Error).message === 'too-large';
        return await sendText(from, big ? 'That file is too large. Please send a smaller photo or PDF (up to 10 MB).' : 'Sorry, we could not receive that file. Please try sending it again.');
      }
      try {
        await saveGuestFile({ eventId: g.eventId, guestId: g.id, kind, buf: media2.buf, name: m.type === 'document' ? m.document?.filename : null, source: 'whatsapp' });
      } catch (err) {
        if (err instanceof UploadError) return await sendText(from, err.message);
        throw err;
      }
      const n = filesOfGuest(g.id, kind).length;
      const cfg = KINDS[kind];
      if (n >= cfg.max) {
        setState(g, null);
        await sendText(from, `Received ✓ Thank you!${cfg.max > 1 ? ' That is the maximum we can take here.' : ''}`);
        await offerCollect(from, g, e, kind);
      } else {
        setState(g, kind);
        await sendText(from, `Received ✓ (${n} of up to ${cfg.max}). Send another, or type DONE.`);
      }
      return;
    }

    // ----- text -----
    if (m.type === 'text') {
      const word = text.replace(/[.!]+$/g, '').trim();
      if (g.waState === 'count') {
        const n = parseInt(word.replace(/\D/g, ''), 10);
        const limit = maxPaxFor(g);
        if (!n || n < 1 || n > limit) return await sendText(from, `Please reply with a number from 1 to ${limit}.`);
        const r = recordRsvp(g, 'yes', { pax: n, via: 'whatsapp' });
        return await afterRsvp(from, g, e, 'yes', r.pax);
      }
      if (/^(done|skip|stop|finish|finished|no more)$/i.test(word) && g.waState) {
        setState(g, null);
        await sendText(from, 'Thank you! 🙏 Everything is saved.');
        await offerCollect(from, g, e);
        return;
      }
      if ((g.waState === 'ticket') && word && !/^rsvp /i.test(word)) {
        saveTravelNote(g, text);
        return await sendText(from, 'Noted ✓ Send a photo or PDF of the ticket too, or type DONE.');
      }
      const k = /^(id|id card|aadhaar|aadhar|passport)$/i.test(word) ? 'id' : /^(ticket|tickets|travel)$/i.test(word) ? 'ticket' : /^(photo|picture|pic)$/i.test(word) ? 'photo' : null;
      if (k && kinds.includes(k)) {
        setState(g, k);
        return await instructions(from, k);
      }
      if (!/^rsvp\s/i.test(text) && rsvpAsked(e, g)) {
        if (YES.test(word)) return await finishOrAskCount(from, g, e, 'yes');
        if (NO.test(word)) return await finishOrAskCount(from, g, e, 'no');
        if (MAYBE.test(word)) return await finishOrAskCount(from, g, e, 'maybe');
      }
      // first message ("RSVP <code>") or anything we do not understand: show the reply buttons
      return await askRsvp(from, g, e);
    }
    // stickers, voice notes, etc.
    await sendText(from, 'Sorry, we can only read text, photos and PDFs here. Reply YES, NO or MAYBE to RSVP.');
  } catch (err) {
    console.error('[whatsapp]', (err as Error).message);
  }
}

async function finishOrAskCount(to: string, g: Guest, e: EventRow, status: RsvpStatus) {
  if (status === 'yes' && !g.family && g.pax > 1) {
    recordRsvp(g, 'yes', { via: 'whatsapp' });
    setState(g, 'count');
    return await sendText(to, `Wonderful! 🎉 How many of you will come (including you)? Reply with a number from 1 to ${g.pax}.`);
  }
  const r = recordRsvp(g, status, { via: 'whatsapp' });
  await afterRsvp(to, g, e, status, r.pax);
}
