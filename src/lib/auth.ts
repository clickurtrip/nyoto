import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { db } from './db';
import { users, orgs, type User, type Org } from './schema';
import { IS_PROD } from './config';

const COOKIE = 'nim_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) {
    if (IS_PROD) throw new Error('AUTH_SECRET must be set to a long random string in production');
    return new TextEncoder().encode('dev-only-secret-not-for-production');
  }
  return new TextEncoder().encode(s);
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 11);
export const checkPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export async function startSession(userId: string) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PROD && (process.env.APP_URL || '').startsWith('https'),
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

/** isSuper: platform owner. isStaff: platform owner or customer manager (may open /admin). */
export type Session = { user: User; org: Org; isSuper: boolean; isStaff: boolean };

function tokenFromRequest(req: Request): string | undefined {
  const header = req.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

async function sessionFromToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const uid = String(payload.uid || '');
    if (!uid) return null;
    const user = db.select().from(users).where(eq(users.id, uid)).get();
    if (!user) return null;
    const org = db.select().from(orgs).where(eq(orgs.id, user.orgId)).get();
    if (!org) return null;
    const isSuper = user.role === 'superadmin';
    if (org.paused && !isSuper) return null; // a paused account cannot sign in or use the app
    return { user, org, isSuper, isStaff: isSuper || user.role === 'manager' };
  } catch {
    return null;
  }
}

const sessionFromCookies = cache(async (): Promise<Session | null> => sessionFromToken((await cookies()).get(COOKIE)?.value));

/**
 * The signed-in session. Route handlers pass their request, so the cookie is read straight from the
 * request headers; some hosting setups lose Next.js's request context inside route handlers, which
 * makes cookies() fail there. Pages and server actions use cookies() as before.
 */
export function getSession(req?: Request): Promise<Session | null> {
  return req ? sessionFromToken(tokenFromRequest(req)) : sessionFromCookies();
}

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect('/login');
  return s;
}

export async function requireSuper(): Promise<Session> {
  const s = await requireSession();
  if (!s.isSuper) redirect('/app');
  return s;
}

export async function requireStaff(): Promise<Session> {
  const s = await requireSession();
  if (!s.isStaff) redirect('/app');
  return s;
}

/** For route handlers: returns the session or null (caller replies 401). */
export const apiSession = getSession;
