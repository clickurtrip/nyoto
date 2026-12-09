import { NextResponse } from 'next/server';
import { getEventFor } from './access';

export const jsonError = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

/** Resolves the event for an API route, or returns an error response. */
export async function eventGuard(params: Promise<{ id: string }>, req?: Request) {
  const { id } = await params;
  const got = await getEventFor(id, req);
  if (!got) return { err: jsonError('Event not found', 404) } as const;
  return { ...got, err: null } as const;
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}
