'use server';
import { eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { normalizePhone } from '@/lib/phone';
import { db } from '@/lib/db';
import { events, orders, orgs, users } from '@/lib/schema';
import { hashPassword, requireStaff, requireSuper, type Session } from '@/lib/auth';
import { newId } from '@/lib/ids';
import { tempPassword } from '@/lib/passwords';
import { DEFS, clearSetting, getSetting, saveSettings } from '@/lib/settings';
import { checkConnection } from '@/lib/whatsapp';
import { sendMail } from '@/lib/mail';


/** Result of creating a login or resetting a password. The password is shown once and never stored in plain text. */
export type LoginResult = { error?: string; login?: { name: string; email: string; phone?: string; password: string } } | undefined;

const orgSchema = z.object({
  id: z.string().min(1),
  billingMode: z.enum(['beta_free', 'list', 'discount', 'commission']),
  discountPct: z.coerce.number().int().min(0).max(90),
  commissionPct: z.coerce.number().int().min(0).max(90),
});

export async function updateOrgBilling(fd: FormData) {
  await requireSuper();
  const p = orgSchema.parse(Object.fromEntries(fd));
  db.update(orgs).set({ billingMode: p.billingMode, discountPct: p.discountPct, commissionPct: p.commissionPct }).where(eq(orgs.id, p.id)).run();
  revalidatePath('/admin');
}

export async function markOrderPaid(fd: FormData) {
  await requireSuper();
  const id = String(fd.get('id') || '');
  db.update(orders).set({ status: 'paid', paidAt: Date.now() }).where(eq(orders.id, id)).run();
  revalidatePath('/admin');
}

/** Platform staff (owner or manager) may only change customer accounts, not other staff. The owner may also manage managers. */
function canTouchOrg(s: Session, orgId: string): boolean {
  const staffHere = db.select({ role: users.role }).from(users).where(eq(users.orgId, orgId)).all().map((u) => u.role);
  if (staffHere.includes('superadmin')) return false;
  if (staffHere.includes('manager')) return s.isSuper;
  return true;
}

const flag = (fd: FormData, k: string) => fd.get(k) === 'on';

const featureSchema = z.object({ maxEvents: z.coerce.number().int().min(0).max(1000).default(0) });

export async function updateAccountFeatures(fd: FormData) {
  const s = await requireStaff();
  const id = String(fd.get('id') || '');
  if (!id || !canTouchOrg(s, id) || id === s.org.id) return;
  const { maxEvents } = featureSchema.parse({ maxEvents: fd.get('maxEvents') || 0 });
  const featCollect = flag(fd, 'featCollect');
  db.update(orgs)
    .set({ featAi: flag(fd, 'featAi'), featWa: flag(fd, 'featWa'), labelsUnlocked: flag(fd, 'labelsUnlocked'), featCollect, maxEvents, paused: flag(fd, 'paused') })
    .where(eq(orgs.id, id))
    .run();
  // Turning documents off also stops asking guests for them on existing events.
  if (!featCollect) db.update(events).set({ collectId: false, collectTicket: false, collectPhoto: false }).where(eq(events.orgId, id)).run();
  revalidatePath('/admin');
}

const accountSchema = z.object({
  name: z.string().trim().min(2, 'Enter their name').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  phone: z.string().trim().max(30).optional(),
  kind: z.enum(['family', 'partner']).default('family'),
  orgName: z.string().trim().max(100).optional(),
  password: z.string().max(100).optional(),
  maxEvents: z.coerce.number().int().min(0).max(1000).default(0),
  billingMode: z.enum(['beta_free', 'list', 'discount', 'commission']).default('beta_free'),
});

/** Creates a login for someone you know. The password is shown once so you can pass it on. */
export async function createAccount(_prev: LoginResult, fd: FormData): Promise<LoginResult> {
  const s = await requireStaff();
  const parsed = accountSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.kind === 'partner' && !d.orgName) return { error: 'Enter the business name for a planner or printer account' };
  if (d.password && d.password.length < 8) return { error: 'A password you type needs at least 8 characters. Leave it empty to generate one.' };
  if (db.select({ id: users.id }).from(users).where(eq(users.email, d.email)).get()) return { error: 'There is already an account with this email' };
  let phone: string | null = null;
  if (d.phone) {
    const ph = normalizePhone(d.phone);
    if (!ph.ok) return { error: `Mobile number: ${ph.reason}` };
    if (db.select({ id: users.id }).from(users).where(eq(users.phone, ph.phone)).get()) return { error: 'There is already an account with this mobile number' };
    phone = ph.phone;
  }
  const password = d.password || tempPassword();
  const passwordHash = await hashPassword(password);
  const orgId = newId();
  const userId = newId();
  db.transaction((tx) => {
    tx.insert(orgs)
      .values({
        id: orgId,
        name: d.kind === 'partner' ? d.orgName! : `${d.name.split(' ')[0]}'s family`,
        kind: d.kind,
        brandName: d.kind === 'partner' ? d.orgName! : null,
        // Only the platform owner decides billing; managers always create free test accounts.
        billingMode: s.isSuper ? d.billingMode : 'beta_free',
        featAi: flag(fd, 'featAi'),
        featWa: flag(fd, 'featWa'),
        featCollect: flag(fd, 'featCollect'),
        maxEvents: d.maxEvents,
        createdAt: Date.now(),
      })
      .run();
    tx.insert(users).values({ id: userId, orgId, email: d.email, phone, name: d.name, passwordHash, role: 'owner', createdAt: Date.now() }).run();
  });
  revalidatePath('/admin');
  return { login: { name: d.name, email: d.email, phone: phone ?? undefined, password } };
}

/** Sets a new one-time password for the account's main login. */
export async function resetAccountPassword(_prev: LoginResult, fd: FormData): Promise<LoginResult> {
  const s = await requireStaff();
  const orgId = String(fd.get('id') || '');
  if (!orgId || !canTouchOrg(s, orgId)) return { error: 'You cannot change this account' };
  const user = db.select().from(users).where(eq(users.orgId, orgId)).orderBy(users.createdAt).get();
  if (!user) return { error: 'This account has no login' };
  const password = tempPassword();
  db.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, user.id)).run();
  return { login: { name: user.name, email: user.email, password } };
}

const managerSchema = z.object({
  name: z.string().trim().min(2, 'Enter their name').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});

/** Creates a customer manager: staff who can create and manage customer accounts, but not billing or customer event data. */
export async function createManager(_prev: LoginResult, fd: FormData): Promise<LoginResult> {
  await requireSuper();
  const parsed = managerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email } = parsed.data;
  if (db.select({ id: users.id }).from(users).where(eq(users.email, email)).get()) return { error: 'There is already an account with this email' };
  const password = tempPassword();
  const passwordHash = await hashPassword(password);
  const orgId = newId();
  db.transaction((tx) => {
    tx.insert(orgs).values({ id: orgId, name: `${name} (team)`, kind: 'family', featAi: true, featWa: true, featCollect: true, createdAt: Date.now() }).run();
    tx.insert(users).values({ id: newId(), orgId, email, name, passwordHash, role: 'manager', createdAt: Date.now() }).run();
  });
  revalidatePath('/admin');
  return { login: { name, email, password } };
}

export async function removeManager(fd: FormData) {
  await requireSuper();
  const userId = String(fd.get('id') || '');
  const u = db.select().from(users).where(eq(users.id, userId)).get();
  if (!u || u.role !== 'manager') return;
  db.delete(users).where(eq(users.id, u.id)).run();
  const hasEvents = db.select({ id: events.id }).from(events).where(eq(events.orgId, u.orgId)).get();
  if (!hasEvents && !db.select({ id: users.id }).from(users).where(eq(users.orgId, u.orgId)).get()) db.delete(orgs).where(inArray(orgs.id, [u.orgId])).run();
  revalidatePath('/admin');
}

// ---------------------------------------------------------------- Settings (owner only)

export type SettingsState = { ok?: boolean; error?: string } | undefined;

/** Saves one group of settings. A blank secret keeps the saved one; a blank ordinary box goes back to the default. */
export async function saveSettingsAction(group: string, _p: SettingsState, fd: FormData): Promise<SettingsState> {
  const s = await requireSuper();
  const entries: Record<string, string> = {};
  for (const d of DEFS.filter((x) => x.group === group)) {
    if (d.kind === 'bool') { entries[d.key] = fd.has(d.key) ? 'true' : 'false'; continue; }
    const v = String(fd.get(d.key) ?? '').trim();
    if (d.kind === 'secret') { if (v) entries[d.key] = v; continue; }
    if (d.kind === 'number' && v && !/^\d{1,6}$/.test(v)) return { error: `${d.label}: enter a whole number` };
    if (d.kind === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { error: `${d.label}: enter a valid email address` };
    if (d.key === 'whatsapp.number' || d.key === 'support.whatsapp') {
      if (v) { const ph = normalizePhone(v); if (!ph.ok) return { error: `${d.label}: ${ph.reason}` }; entries[d.key] = ph.phone; continue; }
    }
    entries[d.key] = v;
  }
  saveSettings(entries, s.user.id);
  revalidatePath('/admin/settings');
  return { ok: true };
}

export async function clearSettingAction(key: string): Promise<SettingsState> {
  await requireSuper();
  if (!DEFS.some((d) => d.key === key)) return { error: 'Unknown setting' };
  clearSetting(key);
  revalidatePath('/admin/settings');
  return { ok: true };
}

export type TestResult = { ok: boolean; lines: string[] };

export async function testWhatsAppAction(): Promise<TestResult> {
  await requireSuper();
  const r = (await checkConnection()) as { ok: boolean; error?: string; [k: string]: unknown };
  if (!r.ok) return { ok: false, lines: [String(r.error || 'WhatsApp did not accept these details.')] };
  const lines = ['Connected to WhatsApp.'];
  if (r.number) lines.push(`Number: ${r.number}${r.name ? ` (${r.name})` : ''}`);
  if (r.quality) lines.push(`Quality: ${r.quality}`);
  if (r.tier) lines.push(`Sending limit: ${String(r.tier).replace('TIER_', 'tier ').replace('_', ' ').toLowerCase()}`);
  const t = r.template as { status?: string; reason?: string } | null;
  if (t?.status) lines.push(`Template "${r.templateName}": ${t.status.toLowerCase()}${t.reason ? ` (${t.reason})` : ''}`);
  if (r.templateNote) lines.push(String(r.templateNote));
  return { ok: true, lines };
}

export async function testOpenAIAction(): Promise<TestResult> {
  await requireSuper();
  const key = getSetting('ai.openai_key');
  if (!key) return { ok: false, lines: ['No OpenAI key is saved yet.'] };
  const base = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  try {
    const res = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
    if (res.status === 401) return { ok: false, lines: ['OpenAI did not accept this key. Create a new one at platform.openai.com and paste it again.'] };
    if (!res.ok) return { ok: false, lines: [`OpenAI answered with an error (${res.status}). Try again in a minute.`] };
    const j = (await res.json()) as { data?: { id: string }[] };
    const model = getSetting('ai.image_model') || 'gpt-image-1';
    const has = (j.data ?? []).some((m) => m.id === model);
    return { ok: true, lines: ['The key works.', has ? `The picture model "${model}" is available.` : `The picture model "${model}" was not in the list. If pictures fail, OpenAI may need your organisation verified, or the model name changed.`, 'Pictures also need credit in your OpenAI billing account.'] };
  } catch {
    return { ok: false, lines: ['Could not reach OpenAI from this server.'] };
  }
}

export async function testEmailAction(): Promise<TestResult> {
  const s = await requireSuper();
  const to = getSetting('notify.admin_email') || s.user.email;
  try {
    await sendMail({ to, subject: 'Nyoto test email', text: 'This is a test from Nyoto. If you can read it, email alerts will work.' });
    return { ok: true, lines: [`A test email was sent to ${to}. Check your inbox (and spam).`] };
  } catch (e) {
    return { ok: false, lines: [(e as Error).message] };
  }
}
