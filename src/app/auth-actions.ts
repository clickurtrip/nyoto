'use server';
import { eq } from 'drizzle-orm';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/lib/db';
import { orgs, users } from '@/lib/schema';
import { checkPassword, endSession, hashPassword, startSession } from '@/lib/auth';
import { newId } from '@/lib/ids';
import { allow } from '@/lib/rate-limit';
import { normalizePhone } from '@/lib/phone';
import { notifySignup } from '@/lib/notify';
import { SUPERADMIN_EMAIL } from '@/lib/config';
import { getBool, getNumber } from '@/lib/settings';

export type FormState = { error?: string; values?: Record<string, string> } | undefined;

async function clientKey() {
  const h = await headers();
  return (h.get('x-forwarded-for') || h.get('x-real-ip') || 'local').split(',')[0].trim();
}

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  phone: z.string().trim().min(1, 'Enter your mobile number').max(30),
  password: z.string().min(8, 'Use at least 8 characters').max(100),
  kind: z.enum(['family', 'partner']),
  orgName: z.string().trim().max(100).optional(),
});

export async function signup(_prev: FormState, fd: FormData): Promise<FormState> {
  const r = await signupInner(fd);
  return r?.error ? { ...r, values: { name: String(fd.get('name') || ''), email: String(fd.get('email') || ''), phone: String(fd.get('phone') || ''), orgName: String(fd.get('orgName') || '') } } : r;
}

async function signupInner(fd: FormData): Promise<FormState> {
  if (!allow(`signup:${await clientKey()}`, 8, 60 * 60 * 1000)) {
    return { error: 'Too many sign-ups from this network. Try again in an hour.' };
  }
  const parsed = signupSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password, kind, orgName } = parsed.data;
  const ph = normalizePhone(parsed.data.phone);
  if (!ph.ok) return { error: `Mobile number: ${ph.reason}. Enter it with the country code, for example +91 98765 43210.` };
  if (!getBool('access.signup_open') && !(SUPERADMIN_EMAIL && email === SUPERADMIN_EMAIL)) {
    return { error: 'Sign-ups are by invitation for now. Ask for a login.' };
  }
  if (kind === 'partner' && !orgName) return { error: 'Enter your business name' };
  if (db.select({ id: users.id }).from(users).where(eq(users.email, email)).get()) {
    return { error: 'An account with this email already exists. Log in instead.' };
  }
  if (db.select({ id: users.id }).from(users).where(eq(users.phone, ph.phone)).get()) {
    return { error: 'An account with this mobile number already exists. Log in instead.' };
  }
  const passwordHash = await hashPassword(password);
  const orgId = newId();
  const userId = newId();
  const isSuper = !!SUPERADMIN_EMAIL && email === SUPERADMIN_EMAIL;
  db.transaction((tx) => {
    tx.insert(orgs)
      .values({
        id: orgId,
        name: kind === 'partner' ? orgName! : `${name.split(' ')[0]}'s family`,
        kind,
        brandName: kind === 'partner' ? orgName! : null,
        // Self-service accounts start without the features that cost money. An admin can switch them on.
        featAi: isSuper || getBool('access.new_ai'),
        featWa: isSuper || getBool('access.new_wa'),
        maxEvents: isSuper ? 0 : getNumber('access.new_max_events'),
        featCollect: true,
        phone: ph.phone,
        createdAt: Date.now(),
      })
      .run();
    tx.insert(users)
      .values({ id: userId, orgId, email, phone: ph.phone, name, passwordHash, role: isSuper ? 'superadmin' : 'owner', createdAt: Date.now() })
      .run();
  });
  if (!isSuper) notifySignup({ name, email, phone: ph.phone, kind });
  await startSession(userId);
  redirect(isSuper ? '/admin' : '/app');
}

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const r = await loginInner(fd);
  return r?.error ? { ...r, values: { login: String(fd.get('login') ?? fd.get('email') ?? '') } } : r;
}

async function loginInner(fd: FormData): Promise<FormState> {
  const ip = await clientKey();
  if (!allow(`login:${ip}`, 12, 15 * 60 * 1000)) return { error: 'Too many attempts. Wait a few minutes and try again.' };
  const who = String(fd.get('login') ?? fd.get('email') ?? '').trim();
  const password = String(fd.get('password') || '');
  if (!who || !password) return { error: 'Enter your email or mobile number, and your password' };
  let user;
  if (who.includes('@')) {
    user = db.select().from(users).where(eq(users.email, who.toLowerCase())).get();
  } else {
    const ph = normalizePhone(who);
    user = ph.ok ? db.select().from(users).where(eq(users.phone, ph.phone)).get() : undefined;
  }
  // Same message for an unknown login and a wrong password, so accounts cannot be probed.
  if (!user || !(await checkPassword(password, user.passwordHash))) return { error: 'Email, mobile number or password is not right' };
  const org = db.select({ paused: orgs.paused }).from(orgs).where(eq(orgs.id, user.orgId)).get();
  if (org?.paused && user.role !== 'superadmin') return { error: 'This account is paused. Contact the person who gave you this login.' };
  await startSession(user.id);
  redirect(user.role === 'superadmin' || user.role === 'manager' ? '/admin' : '/app');
}

export async function logout() {
  await endSession();
  redirect('/');
}
