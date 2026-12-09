import { eq } from 'drizzle-orm';
import { db } from './db';
import { events, guests, users, type Guest } from './schema';
import { APP_URL, SUPERADMIN_EMAIL } from './config';
import { mailConfigured, sendMail } from './mail';
import { getBool, getSetting } from './settings';

const adminEmail = () => getSetting('notify.admin_email') || SUPERADMIN_EMAIL;
const quiet = (p: Promise<unknown>) => { p.catch((e) => console.error('[notify]', (e as Error).message)); };

/** "Someone signed up": an email to the platform owner. */
export function notifySignup(u: { name: string; email: string; phone?: string | null; kind: string }): void {
  if (!getBool('notify.on_signup') || !mailConfigured() || !adminEmail()) return;
  quiet(sendMail({
    to: adminEmail(),
    subject: `New Nyoto sign-up: ${u.name}`,
    text: `${u.name} just created a ${u.kind === 'partner' ? 'planner or printer' : 'family'} account.\n\nEmail: ${u.email}\n${u.phone ? `Mobile: +${u.phone}\n` : ''}\nSee all accounts: ${APP_URL}/admin\n`,
  }));
}

type Pending = { name: string; status: string; pax: number | null };
const GAP = 30 * 60 * 1000;
const state = new Map<string, { lastSent: number; pending: Pending[]; timer: ReturnType<typeof setTimeout> | null }>();

function flush(eventId: string) {
  const st = state.get(eventId);
  if (!st || !st.pending.length) return;
  const items = st.pending.splice(0);
  st.lastSent = Date.now();
  st.timer = null;
  const e = db.select().from(events).where(eq(events.id, eventId)).get();
  if (!e) return;
  const owners = db.select().from(users).where(eq(users.orgId, e.orgId)).all().filter((u) => u.notifyReplies && u.role !== 'manager');
  const word = (s: string) => (s === 'yes' ? 'is coming' : s === 'no' ? "can't come" : 'may come');
  const lines = items.slice(0, 15).map((i) => `- ${i.name} ${word(i.status)}${i.status === 'yes' && i.pax ? ` (${i.pax} ${i.pax === 1 ? 'person' : 'people'})` : ''}`);
  if (items.length > 15) lines.push(`- and ${items.length - 15} more`);
  const text = `${items.length === 1 ? 'A guest has' : `${items.length} guests have`} replied for ${e.coupleNames}:\n\n${lines.join('\n')}\n\nSee all replies: ${APP_URL}/app/events/${e.id}/responses\n\nYou can stop these emails under Settings in Nyoto.`;
  for (const u of owners) quiet(sendMail({ to: u.email, subject: `${items.length === 1 ? 'New reply' : `${items.length} new replies`}: ${e.coupleNames}`, text }));
}

/** A guest replied. Owners get one email per event at most every 30 minutes, with everything since the last one. */
export function notifyReply(g: Guest, status: string, pax: number | null): void {
  try {
    if (!getBool('notify.on_reply') || !mailConfigured()) return;
    const st = state.get(g.eventId) ?? { lastSent: 0, pending: [], timer: null };
    state.set(g.eventId, st);
    st.pending.push({ name: g.name, status, pax });
    if (Date.now() - st.lastSent >= GAP) flush(g.eventId);
    else if (!st.timer) {
      st.timer = setTimeout(() => flush(g.eventId), st.lastSent + GAP - Date.now() + 1000);
      st.timer.unref?.();
    }
  } catch (e) {
    console.error('[notify]', (e as Error).message);
  }
}
void guests;
